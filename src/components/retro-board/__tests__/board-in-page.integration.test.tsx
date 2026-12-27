/** @jest-environment node */
// The server draws the board and the browser takes it over. So this starts
// without a window, and only then gets one.
import { JSDOM } from 'jsdom'
import { COOKIE_KEY_USER_ID, COOKIE_KEY_USER_NAME } from '@/constants'
import { boardChannel } from '@/lib/channel-name'
import { buildDefaultColumnData } from '@/utils/column-utils'
import type { AnonymousUser, Board } from '@/types'
import type { Session } from 'next-auth'

const mockChannel = {
  publish: async () => {},
  subscribe() {},
  unsubscribe() {},
  whenState: async () => {},
}
const mockChannelNames = new Set<string>()
const mockPresence = { presenceData: [], updateStatus: async () => {} }
jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockChannel.publish, channel: mockChannel }),
  useAbly: () => ({ channels: { get: () => mockChannel } }),
  usePresence: () => mockPresence,
  usePresenceListener: () => mockPresence,
}))
jest.mock('@/providers/ably', () => ({
  ABLY_RECONNECTED_EVENT: 'reconnected',
  AblyChannelProvider: ({
    channel,
    children,
  }: React.PropsWithChildren<{ channel: string }>) => {
    mockChannelNames.add(channel)
    return children
  },
  askBeforeLeaving: () => {},
}))
jest.mock('@lambersond/3d-dice-core', () => ({}), { virtual: true })
jest.mock(
  '@lambersond/3d-dice-react',
  () => ({
    DiceRendererProvider: ({ children }: React.PropsWithChildren) => children,
  }),
  { virtual: true },
)
jest.mock('@/hooks/use-live-objects-root', () => ({
  useLiveObjectsRoot: (channel: string) => {
    mockChannelNames.add(channel)
    return {}
  },
}))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: () => {} }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => mockBoardId }))
jest.mock('@/utils/telemetry')
jest.mock('@/server/ai/generate-session-summary', () => ({}))
jest.mock('@/server/board', () => ({
  boardService: { getOpenBoardAgain: () => mockLoadAgain() },
}))
jest.mock('@/server/board-columns/board-columns-service', () => ({}))
jest.mock('@/server/card/card-service', () => ({}))
jest.mock('@/server/card-group/card-group-service', () => ({}))
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mockQuery),
  usePathname: () => '/retro/board-1',
  useRouter: () => ({}),
}))
const mockLoadAgain = jest.fn(() => new Promise(() => {}))
let mockQuery = ''
let mockBoardId = 'board-1'

const GUEST = { id: '3f1c9a52-7d44-4e0b-9a55-0c1f2d3e4b5a', name: 'Robin' }
const MEMBER = { id: 'cmg1x8k2p0000v8l4h3b2a1z9', name: 'Ann' }

const toBoard = (creatorId: string) =>
  ({
    id: mockBoardId,
    name: 'Sprint 12',
    settings: {
      id: 'settings-1',
      ownerId: MEMBER.id,
      isCardAuthoringEnabled: true,
      isUpvotingEnabled: true,
      isCommentsEnabled: true,
      isDragAndDropEnabled: true,
      upvoteAnytime: true,
      members: [{ role: 'OWNER', user: MEMBER }],
      columns: buildDefaultColumnData().map(column => ({
        ...column,
        id: column.columnType,
      })),
    },
    cards: [
      {
        id: 'card-1',
        content: 'Deploys are quick',
        column: 'GOOD',
        creatorId,
        createdBy: 'Whoever wrote it',
        createdAt: new Date(2026, 0, 1),
        upvotedBy: [],
        comments: [],
        actionItems: [],
      },
    ],
    cardGroups: [],
    users: [],
    actionItems: [],
  }) as unknown as Board

type Visitor = {
  session?: Session
  guest?: AnonymousUser
  cardBy: string
  mayBeGuided?: boolean
  isAuthEnabled?: boolean
}

// Loaded anew for each side, as many modules look for a window only once.
async function load({
  session,
  guest,
  cardBy,
  mayBeGuided = false,
  isAuthEnabled = true,
}: Visitor) {
  jest.resetModules()
  const { SessionProvider } = await import('next-auth/react')
  const { ThemeProvider } = await import('next-themes')
  const { BoardMembershipProvider } =
    await import('@/providers/board-memberships')
  const { AuthEnabledContext } = await import('@/hooks/auth-contexts')
  const { BoardVisitor } = await import('../board-visitor')
  const { RetroBoard } = await import('../retro-board')
  // eslint-disable-next-line unicorn/no-null -- what auth() says for nobody
  const serverSession = session ?? null

  return (
    <ThemeProvider attribute='class'>
      <AuthEnabledContext value={isAuthEnabled}>
        <SessionProvider>
          <BoardMembershipProvider>
            <BoardVisitor session={serverSession} guest={guest}>
              <RetroBoard board={toBoard(cardBy)} mayBeGuided={mayBeGuided} />
            </BoardVisitor>
          </BoardMembershipProvider>
        </SessionProvider>
      </AuthEnabledContext>
    </ThemeProvider>
  )
}

// What a browser has and Node has not. Node's own timers, fetch etc. stay.
function openBrowser(html: string, guest?: AnonymousUser) {
  const { window } = new JSDOM(`<div id="root">${html}</div>`, {
    url: 'http://localhost/retro/board-1',
    pretendToBeVisual: true,
  })
  if (guest) {
    window.document.cookie = `${COOKIE_KEY_USER_ID}=${guest.id}`
    window.document.cookie = `${COOKIE_KEY_USER_NAME}=${guest.name}`
  }
  window.localStorage.setItem('theme', 'dark')
  window.matchMedia = globalThis.matchMedia

  const { addEventListener, removeEventListener } = window
  const missing = Object.getOwnPropertyNames(window).filter(
    name => !(name in globalThis),
  )
  const values = {
    ...Object.fromEntries(missing.map(name => [name, window[name]])),
    window,
    navigator: window.navigator,
    localStorage: window.localStorage,
    addEventListener: addEventListener.bind(window),
    removeEventListener: removeEventListener.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
    // Node's would keep the test running.
    BroadcastChannel: undefined,
  }
  const before = Object.keys(values).map(
    name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  )
  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(globalThis, name, { configurable: true, value })
  }

  const close = () => {
    window.close()
    for (const [name, descriptor] of before) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
  return { container: window.document.querySelector('#root')!, close }
}

async function visit(visitor: Visitor, { andReturn = false } = {}) {
  const page = await load(visitor)
  const { renderToString } = await import('react-dom/server')
  const html = renderToString(page)

  const { container, close } = openBrowser(html, visitor.guest)
  const samePage = await load(visitor)
  const { act } = await import('react')
  const { hydrateRoot } = await import('react-dom/client')
  // For other text or elements React draws all of it again. Other attributes
  // and styles it only logs, and leaves as they are.
  const differences: unknown[] = []
  const log = jest
    .spyOn(console, 'error')
    .mockImplementation(message => differences.push(message))
  const root = await act(async () =>
    hydrateRoot(container, samePage, {
      onRecoverableError: error => differences.push(error),
    }),
  )
  log.mockRestore()
  await act(async () => root.unmount())
  if (andReturn) {
    const { createRoot } = await import('react-dom/client')
    const again = createRoot(container)
    await act(async () => again.render(samePage))
    await act(async () => again.unmount())
  }
  close()
  return { html, differences }
}

describe('the board in the page', () => {
  // Nothing has been answered yet, so also not who is signed in.
  beforeEach(() => {
    globalThis.fetch = () => new Promise(() => {})
  })

  // Always in dark mode, which the server can't know.
  it.each([
    {
      who: 'a member',
      session: { user: MEMBER, expires: '' },
      cardBy: MEMBER.id,
      // Only for facilitators.
      shows: 'Board Settings',
    },
    {
      who: 'a member while Google is turned off',
      session: { user: MEMBER, expires: '' },
      isAuthEnabled: false,
      cardBy: MEMBER.id,
      shows: 'Deploys are quick',
    },
    {
      who: 'a returning guest',
      guest: GUEST,
      query: 'guest=true',
      cardBy: GUEST.id,
      shows: 'Deploys are quick',
    },
    { who: 'a new visitor', cardBy: MEMBER.id, shows: 'Continue as guest' },
  ])('is the same in the browser for $who', async visitor => {
    mockQuery = visitor.query ?? ''
    const { html, differences } = await visit(visitor)

    expect(html).toContain(visitor.shows)
    expect(differences).toEqual([])
  })

  it.each([
    ['hides', { mayBeGuided: true, cardBy: GUEST.id }],
    ['shows their own', { mayBeGuided: true, cardBy: MEMBER.id }],
    ['shows', { mayBeGuided: false, cardBy: GUEST.id }],
  ])('%s cards with %j', async (what, visitor) => {
    const { html } = await visit({
      session: { user: MEMBER, expires: '' },
      ...visitor,
    })

    expect(html).toContain('Deploys are quick')
    expect(html.includes('veiled')).toBe(what === 'hides')
  })

  it.each([
    ['only loads the board with the page', false, 0],
    ['loads it again when the browser goes back to that page', true, 1],
  ])('%s', async (_, andReturn, times) => {
    await visit(
      { session: { user: MEMBER, expires: '' }, cardBy: MEMBER.id },
      { andReturn },
    )

    expect(mockLoadAgain).toHaveBeenCalledTimes(times)
  })

  // Ably has no channel called `[Team A] Sprint`.
  it('has one channel for all of the board, that Ably takes', async () => {
    mockBoardId = '[Team A] Sprint'
    mockChannelNames.clear()

    await visit({
      session: { user: MEMBER, expires: '' },
      cardBy: MEMBER.id,
    })

    expect([...mockChannelNames]).toEqual([boardChannel(mockBoardId)])
  })
})
