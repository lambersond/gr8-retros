import { act, screen, useUser, waitFor, within } from '@test-utils'
import { FacilitatorView } from './facilitator-view'
import {
  BoardCardsMessageType,
  BoardCardsProvider,
  useBoardCardsMessageHandlers,
} from '@/providers/retro-board/cards'
import type { ActionItem, Board, Card } from '@/types'

const mockPublish = jest.fn(async () => {})
const mockUpdateBoardControls = jest.fn()
const mockEndRetro = jest.fn()
let mockFacilitatorMode: {
  skippedIds: string[]
  returnedId?: string
  addedIds?: string[]
}
const mockOpenModal = jest.fn()
let mockHasFacilitator = true

jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockPublish }),
}))
jest.mock('@/server/board', () => ({}))
jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({ columns: [] }),
}))

jest.mock('@/providers/retro-board/controls', () => ({
  isSessionLead: () => true,
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      boardControls: { facilitatorMode: mockFacilitatorMode },
    }),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({
      updateBoardControls: mockUpdateBoardControls,
      endRetro: mockEndRetro,
    }),
}))

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board' }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
}))
jest.mock('@/providers/comments-sidebar', () => ({
  useCommentsSidebarActions: () => ({
    openSidebar: jest.fn(),
    openGroupSidebar: jest.fn(),
  }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardMembers: () => [],
  useBoardSettings: () => ({ isClaimed: true }),
  useBoardPermissions: () => ({
    user: { hasFacilitator: mockHasFacilitator },
    userPermissions: { 'actionItems.restricted.canManage': true },
  }),
}))
jest.mock('@/components/column-badge', () => ({ useColumnMap: () => ({}) }))
jest.mock('@/server/card-group/card-group-service', () => ({}))

// The card's own rendering has nothing to do with moving through the queue.
jest.mock('./top-card', () => ({
  TopCard: ({
    item,
  }: {
    item: { data: { content?: string; label?: string } }
  }) => `Now: ${item.data.content ?? item.data.label}`,
}))
jest.mock('./exiting-overlay', () => ({ ExitingOverlay: () => 'Leaving' }))

const card = (id: string, day: number, patch: Partial<Card> = {}) =>
  ({
    id,
    content: id,
    column: 'WENT_WELL',
    isDiscussed: false,
    upvotedBy: [],
    createdAt: new Date(2026, 0, day),
    ...patch,
  }) as unknown as Card

const actionItem = (content: string, patch = {}) =>
  ({ id: content, content, isDone: false, ...patch }) as ActionItem

const board = {
  id: 'board',
  cards: [
    card('Deploys', 1, {
      actionItems: [
        actionItem('Write a runbook', { assignedTo: { name: 'Sam' } }),
        actionItem('Already done', { isDone: true }),
      ],
    }),
    card('Flaky tests', 2, { cardGroupId: 'tests', isDiscussed: true }),
    card('Slow tests', 3, {
      cardGroupId: 'tests',
      actionItems: [actionItem('Split the test job')],
    }),
    card('Demos', 4),
  ],
  cardGroups: [{ id: 'tests', label: 'Tests', column: 'WENT_WELL' }],
} as unknown as Board

// Live messages reach the board through these.
let receive: ReturnType<typeof useBoardCardsMessageHandlers>
function Messages() {
  receive = useBoardCardsMessageHandlers()
  return <></>
}

function View() {
  return (
    <BoardCardsProvider board={board}>
      <Messages />
      <FacilitatorView />
    </BoardCardsProvider>
  )
}

const button = (name: string) => screen.getByRole('button', { name })

const savedChanges = () =>
  (globalThis.fetch as jest.Mock).mock.calls.map(([, init]) =>
    JSON.parse(init.body),
  )

describe('components/retro-board/retro-board-columns/facilitator-view', () => {
  // Saves stay unanswered until a test answers them.
  let answerSaves: (ok: boolean) => Promise<void>

  beforeAll(() => {
    // jsdom has no scrolling; each new top item scrolls the view back up.
    Element.prototype.scrollTo = jest.fn()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockFacilitatorMode = { skippedIds: [] }
    mockHasFacilitator = true
    let waiting: ((response: Response) => void)[] = []
    globalThis.fetch = jest.fn(
      () => new Promise<Response>(resolve => waiting.push(resolve)),
    )
    answerSaves = ok =>
      act(async () => {
        const answered = waiting
        waiting = []
        for (const resolve of answered) {
          resolve({ ok, json: async () => ({}) } as Response)
        }
      })
  })

  // Lets the saves a test left waiting finish, so they can't reach into the
  // next. Going back adds a second one after the first.
  afterEach(async () => {
    await answerSaves(true)
    await answerSaves(true)
  })

  it('leads the discussion actions with Mark Discussed', () => {
    useUser(<View />)

    const actions = within(
      screen.getByRole('group', { name: 'Discussion actions' }),
    ).getAllByRole('button')

    expect(actions[0]).toHaveAccessibleName('Mark Discussed')
    expect(actions[0]).toHaveAccessibleDescription(
      'Mark discussed and move to the next card',
    )
  })

  it('moves on at once, and tells the board when the card is saved', async () => {
    const { user } = useUser(<View />)

    await user.click(button('Mark Discussed'))

    expect(screen.getByText(/Now: Tests/)).toBeInTheDocument()
    expect(savedChanges()).toEqual([{ cardId: 'Deploys', isDiscussed: true }])
    expect(mockPublish).not.toHaveBeenCalled()

    await answerSaves(true)

    expect(mockPublish).toHaveBeenCalledWith({
      data: {
        type: BoardCardsMessageType.UPDATE_CARD,
        payload: { cardId: 'Deploys', patch: { isDiscussed: true } },
      },
    })
  })

  it('brings the card back when it could not be saved', async () => {
    const { user } = useUser(<View />)

    await user.click(button('Mark Discussed'))
    await answerSaves(false)

    expect(screen.getByText(/Now: Deploys/)).toBeInTheDocument()
    expect(mockPublish).not.toHaveBeenCalled()
  })

  it('moves on by one card for a double-click', async () => {
    const { user } = useUser(<View />)

    await user.dblClick(button('Mark Discussed'))

    expect(screen.getByText(/Now: Tests/)).toBeInTheDocument()
  })

  it('goes back through a group and a card marked discussed', async () => {
    const { user } = useUser(<View />)
    expect(button('Back')).toBeDisabled()

    await user.click(button('Mark Discussed'))
    await answerSaves(true)
    await user.click(button('Mark Discussed'))
    await answerSaves(true)
    expect(screen.getByText(/Now: Demos/)).toBeInTheDocument()

    await user.click(button('Back'))
    expect(screen.getByText(/Now: Tests/)).toBeInTheDocument()
    // Flaky tests was ticked off before the group was, so it stays that way.
    expect(savedChanges().slice(1)).toEqual([
      { cardId: 'Slow tests', isDiscussed: true },
      { cardId: 'Slow tests', isDiscussed: false },
    ])

    await user.click(button('Back'))
    expect(screen.getByText(/Now: Deploys/)).toBeInTheDocument()
    expect(button('Back')).toBeDisabled()
  })

  it('goes back one item for a double-click', async () => {
    const { user } = useUser(<View />)
    await user.click(button('Mark Discussed'))
    await user.click(button('Mark Discussed'))

    await user.dblClick(button('Back'))

    expect(screen.getByText(/Now: Tests/)).toBeInTheDocument()
  })

  it('reopens every card of a group someone else marked discussed', async () => {
    const { user } = useUser(<View />)
    for (const cardId of ['Deploys', 'Slow tests']) {
      act(() =>
        receive.UPDATE_CARD({
          payload: { cardId, patch: { isDiscussed: true } },
        }),
      )
    }

    await user.click(button('Back'))

    expect(savedChanges()).toEqual([
      { cardId: 'Flaky tests', isDiscussed: false },
      { cardId: 'Slow tests', isDiscussed: false },
    ])
  })

  it('stays on the card gone back to when its older change arrives late', async () => {
    const { user } = useUser(<View />)
    await user.click(button('Mark Discussed'))
    await answerSaves(true)

    await user.click(button('Back'))
    act(() =>
      receive.UPDATE_CARD({
        payload: { cardId: 'Deploys', patch: { isDiscussed: true } },
      }),
    )

    expect(screen.getByText(/Now: Deploys/)).toBeInTheDocument()
    // Nor does the copy that was fading out cover it.
    expect(screen.queryByText(/Leaving/)).not.toBeInTheDocument()
  })

  it('shows the card gone back to even if another has overtaken it', async () => {
    const { user, rerender } = useUser(<View />)
    act(() => receive.SORT_CARDS({ payload: { sort: 'BY_UPVOTES' } }))
    await user.click(button('Mark Discussed'))
    act(() =>
      receive.TOGGLE_UPVOTE({
        payload: { cardId: 'Slow tests', userId: 'someone' },
      }),
    )

    await user.click(button('Back'))
    mockFacilitatorMode =
      mockUpdateBoardControls.mock.calls[0][0].facilitatorMode
    rerender(<View />)

    expect(screen.getByText(/Now: Deploys/)).toBeInTheDocument()
  })

  it('goes back to a skipped card without touching the other skips', async () => {
    const { user, rerender } = useUser(<View />)
    mockFacilitatorMode = { skippedIds: ['card-Demos', 'card-Deploys'] }
    rerender(<View />)
    expect(screen.getByText(/Now: Tests/)).toBeInTheDocument()

    await user.click(button('Back'))

    expect(mockUpdateBoardControls).toHaveBeenCalledWith({
      facilitatorMode: {
        isActive: true,
        skippedIds: ['card-Demos'],
        returnedId: 'card-Deploys',
        addedIds: ['card-Deploys'],
      },
    })
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('says what was not discussed at the end, and goes back or ends there', async () => {
    mockFacilitatorMode = { skippedIds: ['card-Deploys', 'group-tests'] }
    const { user } = useUser(<View />)

    await user.click(button('Mark Discussed'))
    await waitFor(() =>
      expect(
        screen.getByText('2 not discussed: 2 skipped'),
      ).toBeInTheDocument(),
    )
    await user.click(button('End Retro'))
    expect(mockEndRetro).toHaveBeenCalledTimes(1)
    await user.click(button('Back'))

    expect(screen.getByText(/Now: Demos/)).toBeInTheDocument()
  })

  it('brings a leftover up for everyone, and keeps it when that is skipped', async () => {
    const skippedIds = ['card-Deploys', 'group-tests', 'card-Demos']
    mockFacilitatorMode = { skippedIds }
    const { user, rerender } = useUser(<View />)

    await user.click(button('Discuss Now: Tests'))
    mockFacilitatorMode =
      mockUpdateBoardControls.mock.lastCall[0].facilitatorMode
    rerender(<View />)
    expect(screen.getByText(/Now: Tests/)).toBeInTheDocument()

    await user.click(button('Skip'))
    expect(mockUpdateBoardControls).toHaveBeenLastCalledWith({
      facilitatorMode: {
        isActive: true,
        skippedIds: ['card-Deploys', 'card-Demos', 'group-tests'],
        addedIds: ['group-tests'],
      },
    })
  })

  it('ends with the open action items, who has them, and the report', async () => {
    mockFacilitatorMode = {
      skippedIds: ['card-Deploys', 'group-tests', 'card-Demos'],
    }
    const { user } = useUser(<View />)

    expect(button('Write a runbook Sam')).toBeInTheDocument()
    expect(screen.queryByText('Already done')).not.toBeInTheDocument()
    await user.click(button('Split the test job Unassigned'))
    expect(mockOpenModal).toHaveBeenLastCalledWith(
      'UpsertActionItemModal',
      expect.objectContaining({ defaultContent: 'Split the test job' }),
    )

    await user.click(button('Report'))
    expect(mockOpenModal).toHaveBeenLastCalledWith(
      'PDFPreviewerModal',
      expect.objectContaining({ type: 'ReportDetails' }),
    )
  })

  it('offers the report only to facilitators on a claimed board', () => {
    mockHasFacilitator = false
    mockFacilitatorMode = {
      skippedIds: ['card-Deploys', 'group-tests', 'card-Demos'],
    }
    useUser(<View />)

    expect(button('End Retro')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Report' }),
    ).not.toBeInTheDocument()
  })
})
