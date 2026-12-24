import { act, render, waitFor } from '@testing-library/react'
import { RetroBoardControlsProvider } from '../provider'
import { useBoardControlsActions, useBoardControlsState } from '../selectors'
import { useVotingRoster } from '@/components/board-controls/voting/use-voting-roster'
import { VotingState } from '@/enums'
import { FakeLiveObjectsServer } from '@/mocks/fake-live-objects'
import { reportIssue } from '@/utils/telemetry'
import type {
  RetroBoardControls,
  RetroBoardControlsActions,
  RetroBoardControlsState,
} from '../types'
import type { VotingRoster } from '@/components/board-controls/voting/types'
import type { Context } from 'react'

// The real provider, useBoardControlsLiveMap, useVoting and the voting roster
// on top of the fake LiveObjects server; each rendered tab is its own Ably
// client and user.

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

jest.mock('@/utils/live-objects', () => ({
  createLiveMap: (entries?: Record<string, unknown>) =>
    jest.requireActual('@/mocks/fake-live-objects').fakeCreateLiveMap(entries),
}))

jest.mock('ably/react', () => {
  const { createContext, useContext } = jest.requireActual('react')
  const MockAblyContext = createContext(undefined)
  return { MockAblyContext, useAbly: () => useContext(MockAblyContext) }
})

jest.mock('@/hooks/use-auth', () => {
  const { createContext, useContext } = jest.requireActual('react')
  const MockUserIdContext = createContext('')
  return {
    MockUserIdContext,
    useAuth: () => ({ user: { id: useContext(MockUserIdContext) } }),
  }
})

jest.mock('@/providers/retro-board/board-settings', () => ({
  isFacilitateSessionAvailable: () => false,
  useBoardMembers: () => [],
  useBoardSettings: () => ({
    settings: {
      timer: { subsettings: { defaultDuration: { value: 300 } } },
      voting: {
        subsettings: {
          votingMode: { choice: 'MULTI' },
          limit: { value: 3 },
          restricted: { enabled: false },
        },
      },
    },
  }),
}))

// Everyone in these tests is on the board.
jest.mock('@/providers/viewing-members', () => ({
  useViewingMembers: () => ({
    viewingMembers: Object.fromEntries(
      ['lead', 'ann', 'bob', 'carol'].map(id => [id, { name: id }]),
    ),
  }),
}))

jest.mock('@/hooks/use-countdown-timer', () => ({
  useCountdownTimer: () => ({
    formatted: '05:00',
    isRunning: false,
    start: () => {},
    pause: () => {},
    setSeconds: () => {},
    secondsLeft: 300,
  }),
}))

jest.mock('@/hooks/use-music', () => ({
  useMusic: () => ({
    musicRef: { current: undefined },
    dingRef: { current: undefined },
    tickingRef: { current: undefined },
    isPlaying: false,
    startMusic: () => {},
    pauseMusic: () => {},
    changeTrackById: () => {},
    selectedTrackOption: { id: 'track', label: 'Track' },
    startTicking: () => {},
    stopTicking: () => {},
    playDing: () => {},
  }),
}))

const { MockAblyContext } = jest.requireMock('ably/react') as {
  MockAblyContext: Context<unknown>
}
const { MockUserIdContext } = jest.requireMock('@/hooks/use-auth') as {
  MockUserIdContext: Context<string>
}

type Tab = {
  state: RetroBoardControlsState
  actions: RetroBoardControlsActions
  roster: VotingRoster
}

function Capture({ tab }: Readonly<{ tab: Partial<Tab> }>) {
  tab.state = useBoardControlsState(s => s)
  tab.actions = useBoardControlsActions(a => a)
  tab.roster = useVotingRoster()
  return <></>
}

// The retry of a rejected cast waits 300–800 ms.
const RETRY_WAIT_MS = 800

async function deliver(server: FakeLiveObjectsServer) {
  await act(async () => server.flush())
}

async function openTab(server: FakeLiveObjectsServer, userId: string) {
  const isFirst = server.clients.length === 0
  const client = server.connect()
  const tab: Partial<Tab> = {}
  render(
    <MockAblyContext.Provider value={client.ably}>
      <MockUserIdContext.Provider value={userId}>
        <RetroBoardControlsProvider boardId='board'>
          <Capture tab={tab} />
        </RetroBoardControlsProvider>
      </MockUserIdContext.Provider>
    </MockAblyContext.Provider>,
  )
  if (isFirst) {
    await waitFor(() => expect(server.pending).toBe(1))
    await deliver(server)
  }
  await waitFor(() => expect(tab.state?.boardControls.voting.limit).toBe(3))
  return tab as Tab
}

async function boardWithOpenVote() {
  const server = new FakeLiveObjectsServer()
  const lead = await openTab(server, 'lead')
  const ann = await openTab(server, 'ann')
  const annElsewhere = await openTab(server, 'ann')
  const bob = await openTab(server, 'bob')
  act(() => lead.actions.openVoting())
  await deliver(server)
  return { server, lead, ann, annElsewhere, bob }
}

async function cast(tab: Tab, ...cardIds: string[]) {
  for (const id of cardIds) act(() => tab.actions.addMyVote(id))
  let submitting = Promise.resolve()
  act(() => {
    submitting = tab.actions.submitVotes()
  })
  return submitting
}

// How a tab still running the code from before the votes map (loaded before a
// deploy) casts: it rewrites the whole board controls as it sees them, with
// its votes added to voting.collectedVotes.
async function castFromOldTab(
  server: FakeLiveObjectsServer,
  userId: string,
  ...cardIds: string[]
) {
  const oldTab = server.connect()
  const controls = oldTab.root
    .get('boardControlsV5')
    .compact() as RetroBoardControls
  const write = oldTab.root.set('boardControlsV5', {
    ...controls,
    voting: {
      ...controls.voting,
      collectedVotes: { ...controls.voting.collectedVotes, [userId]: cardIds },
    },
  })
  await deliver(server)
  await write
}

const ids = (people: { id: string }[]) => people.map(person => person.id)

describe('voting through the board controls provider', () => {
  afterEach(() => jest.useRealTimers())

  it('records votes cast in the same round trip and shows them in every tab', async () => {
    const { server, lead, ann, annElsewhere, bob } = await boardWithOpenVote()

    const casting = [cast(ann, 'card-1', 'card-2'), cast(bob, 'card-1')]
    expect(ann.state.isSubmittingVotes).toBe(true)
    await deliver(server)
    await act(() => Promise.all(casting))

    expect(annElsewhere.state.hasVoted).toBe(true)
    expect(annElsewhere.state.votes).toEqual(['card-1', 'card-2'])
    expect(ann.state.isSubmittingVotes).toBe(false)

    act(() => lead.actions.closeVoting())
    await deliver(server)

    expect(bob.state.boardControls.voting).toMatchObject({
      state: VotingState.CLOSED,
      results: { 'card-1': ['ann', 'bob'], 'card-2': ['ann'] },
    })
  })

  it('tells someone whose cast arrived just after the count', async () => {
    const { server, lead, ann, bob } = await boardWithOpenVote()
    const annCasting = cast(ann, 'card-1')
    await deliver(server)
    await act(() => annCasting)

    // The lead closes the vote before Bob's cast reaches them.
    const bobCasting = cast(bob, 'card-1', 'card-2')
    act(() => lead.actions.closeVoting())
    await deliver(server)
    await act(() => bobCasting)

    expect(bob.state.boardControls.voting.results).toEqual({
      'card-1': ['ann'],
    })
    expect(bob.state.uncountedPicks).toBe(2)
    expect(ann.state.uncountedPicks).toBe(0)
  })

  it('counts the votes cast from a tab still on the code from before the deploy', async () => {
    const { server, lead, ann } = await boardWithOpenVote()

    await castFromOldTab(server, 'carol', 'card-2')
    const casting = cast(ann, 'card-1')
    await deliver(server)
    await act(() => casting)

    expect(ids(lead.roster.submitted)).toEqual(['ann', 'carol'])
    expect(ids(lead.roster.pending)).toEqual(['bob', 'lead'])

    act(() => lead.actions.closeVoting())
    await deliver(server)

    expect(ann.state.boardControls.voting.results).toEqual({
      'card-1': ['ann'],
      'card-2': ['carol'],
    })
  })

  it('offers to cast again when the cast fails twice', async () => {
    const { server, ann } = await boardWithOpenVote()
    jest.useFakeTimers()
    server.failNextWrite()
    server.failNextWrite()

    const casting = cast(ann, 'card-1')
    await deliver(server) // first attempt rejected
    await act(() => jest.advanceTimersByTimeAsync(RETRY_WAIT_MS))
    expect(server.pending).toBe(1)
    await deliver(server) // the retry is rejected too
    await act(() => casting)

    expect(ann.state.voteSubmitFailed).toBe(true)
    expect(ann.state.hasVoted).toBe(false)

    const again = cast(ann)
    await deliver(server)
    await act(() => again)

    expect(ann.state.hasVoted).toBe(true)
    expect(ann.state.voteSubmitFailed).toBe(false)
  })

  it('does not retry a rejected cast into the round that replaced it', async () => {
    const { server, lead, ann } = await boardWithOpenVote()
    jest.useFakeTimers()
    server.failNextWrite()

    const casting = cast(ann, 'card-1')
    act(() => lead.actions.resetVoting())
    act(() => lead.actions.openVoting())
    // Ann's cast is rejected once the vote has been reset and reopened.
    await deliver(server)
    await act(() => jest.advanceTimersByTimeAsync(RETRY_WAIT_MS))
    await deliver(server)
    await act(() => casting)

    expect(lead.state.boardControls.voting.state).toBe(VotingState.OPEN)
    expect(lead.state.voteSubmissions).toEqual({})
    expect(ann.state.hasVoted).toBe(false)
    expect(ann.state.votes).toEqual([])
    expect(ann.state.voteSubmitFailed).toBe(false)
  })

  it('does not retry a rejected cast into a new round that has arrived but not rendered yet', async () => {
    const { server, lead, ann } = await boardWithOpenVote()
    const castRound = ann.state.boardControls.voting.roundId
    jest.useFakeTimers()
    server.failNextWrite()

    const casting = cast(ann, 'card-1')
    act(() => lead.actions.resetVoting())
    act(() => lead.actions.openVoting())
    // Nothing re-renders until this act ends: Ann's cast is rejected and the
    // reset + reopen reach her board, then the retry fires.
    await act(async () => {
      server.flush()
      await jest.advanceTimersByTimeAsync(RETRY_WAIT_MS)
      expect(ann.state.boardControls.voting.roundId).toBe(castRound)
    })
    await deliver(server)
    await act(() => casting)

    expect(lead.state.boardControls.voting.roundId).not.toBe(castRound)
    expect(lead.state.voteSubmissions).toEqual({})
    expect(ann.state.voteSubmitFailed).toBe(false)
    expect(reportIssue).not.toHaveBeenCalledWith('vote_submit_failed', {
      attempt: 2,
    })
  })
})
