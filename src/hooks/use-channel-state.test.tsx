import { act, renderHook, waitFor } from '@testing-library/react'
import { useBoardControlsLiveMap } from './use-channel-state'
import { VotingMode, VotingState } from '@/enums'
import { FakeLiveObjectsServer } from '@/mocks/fake-live-objects'
import { reportIssue } from '@/utils/telemetry'
import type {
  RetroBoardControls,
  VoteSubmissions,
} from '@/providers/retro-board/controls/types'
import type { LivePath } from '@/types/live-objects'
import type { Context, ReactNode } from 'react'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

jest.mock('@/utils/live-objects', () => ({
  createLiveMap: (entries?: Record<string, unknown>) =>
    jest.requireActual('@/mocks/fake-live-objects').fakeCreateLiveMap(entries),
}))

// Each rendered hook is one browser: useAbly hands it its own fake client.
jest.mock('ably/react', () => {
  const { createContext, useContext } = jest.requireActual('react')
  const MockAblyContext = createContext(undefined)
  return { MockAblyContext, useAbly: () => useContext(MockAblyContext) }
})

const { MockAblyContext } = jest.requireMock('ably/react') as {
  MockAblyContext: Context<unknown>
}

type Board = ReturnType<typeof useBoardControlsLiveMap>

const SEEDED_LIMIT = 4

async function deliver(server: FakeLiveObjectsServer) {
  await act(async () => server.flush())
}

/** Renders the hook in a "browser" that talks to Ably through `ably`. */
function renderBoard(ably: unknown, defaultVotingLimit = SEEDED_LIMIT) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MockAblyContext.Provider value={ably}>{children}</MockAblyContext.Provider>
  )
  const { result } = renderHook(
    () => useBoardControlsLiveMap({ channelName: 'board', defaultVotingLimit }),
    { wrapper },
  )
  return result
}

/** Opens the board in a new "browser"; by default the first one seeds it. */
async function connect(
  server: FakeLiveObjectsServer,
  seeds = server.clients.length === 0,
) {
  const result = renderBoard(server.connect().ably)
  if (seeds) {
    await waitFor(() => expect(server.pending).toBe(1))
    await deliver(server)
  }
  await waitFor(() =>
    expect(result.current.boardControls.voting.limit).toBe(SEEDED_LIMIT),
  )
  return result
}

const voting = (board: { current: Board }, state: VotingState) => ({
  voting: { ...board.current.boardControls.voting, state },
})

const roundOf = (board: { current: Board }) =>
  board.current.boardControls.voting.roundId

/**
 * What a tab still running the code from before the votes map does to cast or
 * take back a vote: it rewrites the whole board controls as it sees them,
 * with everyone's votes in voting.collectedVotes.
 */
async function writeFromOldTab(
  server: FakeLiveObjectsServer,
  update: (collectedVotes: VoteSubmissions) => VoteSubmissions,
) {
  const oldTab = server.connect()
  const controls = oldTab.root
    .get('boardControlsV5')
    .compact() as RetroBoardControls
  const write = oldTab.root.set('boardControlsV5', {
    ...controls,
    voting: {
      ...controls.voting,
      collectedVotes: update(controls.voting.collectedVotes ?? {}),
    },
  })
  await deliver(server)
  await write
}

async function openBoardWithVote() {
  const server = new FakeLiveObjectsServer()
  const facilitator = await connect(server)
  const ann = await connect(server)
  const bob = await connect(server)
  const opening = facilitator.current.updateBoardControlsAndResetVotes(
    voting(facilitator, VotingState.OPEN),
  )
  await deliver(server)
  await opening
  return { server, facilitator, ann, bob }
}

describe('hooks/use-channel-state', () => {
  afterEach(() => jest.useRealTimers())

  it('seeds a new board once, with empty submissions', async () => {
    const server = new FakeLiveObjectsServer()
    const first = await connect(server)
    await connect(server)

    expect(server.pending).toBe(0)
    expect(first.current.boardControls.voting).toEqual({
      state: VotingState.IDLE,
      mode: VotingMode.MULTI,
      limit: SEEDED_LIMIT,
      results: {},
      // Tabs still on the pre-deploy code read and tally this field.
      collectedVotes: {},
    })
    expect(first.current.voteSubmissions).toEqual({})
  })

  // A tab without a connection would tell them later, with all it knew by then.
  it('sees a timer run out without telling the others', async () => {
    const server = new FakeLiveObjectsServer()
    const board = await connect(server)
    jest.useFakeTimers()
    void board.current.updateBoardControls({
      timer: {
        startedAt: Date.now(),
        remaining: 60,
        isPlaying: true,
        isCompleted: false,
      },
    })
    await deliver(server)
    expect(board.current.boardControls.timer.isPlaying).toBe(true)

    // As after the computer has slept: the time is later, few ticks have passed.
    jest.setSystemTime(Date.now() + 60_000)
    act(() => jest.advanceTimersByTime(1000))

    expect(board.current.boardControls.timer.isPlaying).toBe(false)
    expect(server.pending).toBe(0)
  })

  it('is ready once updates would be shared rather than dropped', async () => {
    const server = new FakeLiveObjectsServer()
    const board = renderBoard(server.connect().ably)
    expect(board.current.isReady).toBe(false)

    await waitFor(() => expect(server.pending).toBe(1))
    await deliver(server)
    await waitFor(() => expect(board.current.isReady).toBe(true))
  })

  it.each([
    [0, 1],
    [250, 100],
  ])(
    'seeds a board-settings default of %i votes per person as %i',
    async (setting, seeded) => {
      const server = new FakeLiveObjectsServer()
      const board = renderBoard(server.connect().ably, setting)
      await waitFor(() => expect(server.pending).toBe(1))
      await deliver(server)

      await waitFor(() =>
        expect(board.current.boardControls.voting.limit).toBe(seeded),
      )
    },
  )

  it('counts the votes of a board from before the votes map as old tabs change them', async () => {
    const server = new FakeLiveObjectsServer()
    const legacy = server.connect()
    const seeding = legacy.root.set('boardControlsV5', {
      timer: { isPlaying: false, isCompleted: false },
      voting: {
        state: VotingState.OPEN,
        mode: VotingMode.MULTI,
        limit: SEEDED_LIMIT,
        results: {},
        collectedVotes: { ann: ['card-1'], bob: ['card-2'] },
      },
    })
    server.flush()
    await seeding

    const board = await connect(server, true)
    expect(board.current.voteSubmissions).toEqual({
      ann: ['card-1'],
      bob: ['card-2'],
    })

    // Ann, still on her old tab, takes her vote back.
    await writeFromOldTab(server, ({ bob }) => ({ bob }))

    expect(board.current.voteSubmissions).toEqual({ bob: ['card-2'] })
  })

  it('counts the votes cast from an old tab mid-round, the map winning for anyone in both', async () => {
    const { server, facilitator, ann } = await openBoardWithVote()

    await writeFromOldTab(server, () => ({
      ann: ['card-9'],
      carol: ['card-8'],
    }))
    expect(facilitator.current.voteSubmissions).toEqual({
      ann: ['card-9'],
      carol: ['card-8'],
    })

    const cast = ann.current.setVoteSubmission('ann', ['card-1'], roundOf(ann))
    await deliver(server)
    await cast

    expect(facilitator.current.voteSubmissions).toEqual({
      ann: ['card-1'],
      carol: ['card-8'],
    })
  })

  it("empties the old tabs' votes in the same write that starts the next round", async () => {
    const { server, facilitator, ann } = await openBoardWithVote()
    await writeFromOldTab(server, () => ({ carol: ['card-9'] }))

    const reopening = facilitator.current.updateBoardControlsAndResetVotes(
      voting(facilitator, VotingState.OPEN),
    )
    await deliver(server)
    await reopening

    for (const board of [facilitator, ann]) {
      expect(board.current.boardControls.voting.collectedVotes).toEqual({})
      expect(board.current.voteSubmissions).toEqual({})
    }
  })

  it('keeps votes cast in the same round trip as each other and as a board write', async () => {
    const { server, facilitator, ann, bob } = await openBoardWithVote()

    const writes = [
      ann.current.setVoteSubmission('ann', ['card-1', 'card-1'], roundOf(ann)),
      bob.current.setVoteSubmission('bob', [], roundOf(bob)),
      facilitator.current.updateBoardControls({
        music: { shouldPlay: true, isPlaying: true, trackId: 'lofi' },
      }),
    ]
    await deliver(server)
    await Promise.all(writes)

    for (const board of [facilitator, ann, bob]) {
      expect(board.current.voteSubmissions).toEqual({
        ann: ['card-1', 'card-1'],
        bob: [],
      })
      expect(board.current.boardControls.music.trackId).toBe('lofi')
      expect(board.current.boardControls.voting.state).toBe(VotingState.OPEN)
    }
  })

  it('does not reopen a vote closed while a vote was on its way', async () => {
    const { server, facilitator, bob } = await openBoardWithVote()

    const close = facilitator.current.updateBoardControls({
      voting: {
        ...facilitator.current.boardControls.voting,
        state: VotingState.CLOSED,
        results: {},
      },
    })
    const lateVote = bob.current.setVoteSubmission(
      'bob',
      ['card-2'],
      roundOf(bob),
    )
    await deliver(server)
    await Promise.all([close, lateVote])

    expect(bob.current.boardControls.voting.state).toBe(VotingState.CLOSED)
    expect(facilitator.current.boardControls.voting.results).toEqual({})
  })

  it.each([
    ['before', true],
    ['after', false],
  ])(
    'starts the next round empty when a vote is sent just %s the reset',
    async (_, voteFirst) => {
      const { server, facilitator, ann, bob } = await openBoardWithVote()
      const cast = ann.current.setVoteSubmission(
        'ann',
        ['card-1'],
        roundOf(ann),
      )
      await deliver(server)
      await cast

      const send = [
        () => bob.current.setVoteSubmission('bob', ['card-2'], roundOf(bob)),
        () =>
          facilitator.current.updateBoardControlsAndResetVotes(
            voting(facilitator, VotingState.IDLE),
          ),
      ]
      const writes = (voteFirst ? send : send.toReversed()).map(write =>
        write(),
      )
      await deliver(server)
      await Promise.all(writes)

      for (const board of [facilitator, ann, bob]) {
        expect(board.current.voteSubmissions).toEqual({})
        expect(board.current.boardControls.voting.state).toBe(VotingState.IDLE)
      }
    },
  )

  it('writes a vote only while its round is still the shared one', async () => {
    const { server, facilitator, ann, bob } = await openBoardWithVote()
    const previousRound = roundOf(ann)
    const reopening = facilitator.current.updateBoardControlsAndResetVotes(
      voting(facilitator, VotingState.OPEN),
    )
    await deliver(server)
    await reopening

    const writes = [
      ann.current.setVoteSubmission('ann', ['card-1'], previousRound),
      bob.current.setVoteSubmission('bob', ['card-2'], roundOf(bob)),
    ]
    await deliver(server)

    await expect(Promise.all(writes)).resolves.toEqual([false, true])
    expect(facilitator.current.voteSubmissions).toEqual({ bob: ['card-2'] })
  })

  it('writes no vote once its round has closed', async () => {
    const { server, facilitator, ann } = await openBoardWithVote()
    const round = roundOf(ann)
    const closing = facilitator.current.updateBoardControls(
      voting(facilitator, VotingState.CLOSED),
    )
    await deliver(server)
    await closing

    const write = ann.current.setVoteSubmission('ann', ['card-1'], round)
    await deliver(server)

    await expect(write).resolves.toBe(false)
    expect(roundOf(facilitator)).toBe(round)
    expect(facilitator.current.voteSubmissions).toEqual({})
  })

  describe('when Ably refuses writes synchronously (channel detached)', () => {
    const detached = Object.assign(new Error('Channel is detached'), {
      code: 90_001,
    })
    const refuse = () => {
      throw detached
    }
    const detachedRoot: LivePath = {
      get: () => detachedRoot,
      compact: () => {}, // nothing stored yet
      subscribe: () => ({ unsubscribe: () => {} }),
      set: refuse,
      remove: refuse,
      batch: refuse,
    }

    async function openDetachedBoard() {
      const ably = {
        channels: {
          get: () => ({
            whenState: async () => {},
            object: { get: async () => detachedRoot },
          }),
        },
      }
      const result = renderBoard(ably)
      // The refused seed is reported and surfaced, never thrown.
      await waitFor(() => expect(result.current.error).toBe(detached))
      expect(reportIssue).toHaveBeenCalledWith('board_controls_init_failed', {
        code: 90_001,
      })
      return result
    }

    it.each([
      [
        'updateBoardControls',
        (board: Board) =>
          board.updateBoardControls({ chosenFacilitatorId: 'ann' }),
        false,
      ],
      [
        'updateBoardControlsAndResetVotes',
        (board: Board) =>
          board.updateBoardControlsAndResetVotes({
            chosenFacilitatorId: 'ann',
          }),
        true,
      ],
    ])(
      '%s reports it and hands back a rejection instead of throwing',
      async (_, write, resetsVotes) => {
        const board = await openDetachedBoard()

        let written!: Promise<void>
        expect(() => {
          written = write(board.current)
        }).not.toThrow()

        await expect(written).rejects.toBe(detached)
        expect(reportIssue).toHaveBeenCalledWith(
          'board_controls_write_failed',
          {
            keys: 'chosenFacilitatorId',
            resetsVotes,
            code: 90_001,
          },
        )
      },
    )

    it('removeVoteSubmission hands back a rejection instead of throwing', async () => {
      const board = await openDetachedBoard()

      let written!: Promise<unknown>
      expect(() => {
        written = board.current.removeVoteSubmission('ann')
      }).not.toThrow()

      await expect(written).rejects.toBe(detached)
    })

    it('setVoteSubmission hands back a rejection instead of throwing', async () => {
      // A board whose open round was loaded before the channel detached, so
      // the cast gets past the round check and reaches the refused write.
      const openRound = {
        timer: { isPlaying: false, isCompleted: false },
        voting: { state: VotingState.OPEN, roundId: 'round-1' },
      }
      const loadedRoot: LivePath = {
        ...detachedRoot,
        get: () => loadedRoot,
        compact: () => openRound,
      }
      const board = renderBoard({
        channels: {
          get: () => ({
            whenState: async () => {},
            object: { get: async () => loadedRoot },
          }),
        },
      })
      await waitFor(() =>
        expect(board.current.boardControls.voting.state).toBe(VotingState.OPEN),
      )

      let written!: Promise<unknown>
      expect(() => {
        written = board.current.setVoteSubmission('ann', [], 'round-1')
      }).not.toThrow()

      await expect(written).rejects.toBe(detached)
    })
  })

  it('reports a rejected board write and hands the rejection to the caller', async () => {
    const { server, facilitator } = await openBoardWithVote()
    server.failNextWrite()

    const write = facilitator.current.updateBoardControls({
      chosenFacilitatorId: 'ann',
    })
    await deliver(server)

    await expect(write).rejects.toThrow('rejected')
    expect(reportIssue).toHaveBeenCalledWith('board_controls_write_failed', {
      keys: 'chosenFacilitatorId',
      resetsVotes: false,
      code: undefined,
    })
    expect(facilitator.current.boardControls.chosenFacilitatorId).toBe(
      undefined,
    )
  })
})
