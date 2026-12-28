import { render } from '@testing-library/react'
import { RetroBoardControlsProvider } from './provider'
import { useBoardControlsActions, useBoardControlsState } from './selectors'
import { GuidedPhase, VotingMode, VotingState } from '@/enums'
import { reportIssue } from '@/utils/telemetry'
import type {
  RetroBoardControls,
  RetroBoardControlsActions,
  VoteSubmissions,
} from './types'

let mockControls: RetroBoardControls
let mockSubmissions: VoteSubmissions
let mockFacilitatorModeEnabled: boolean
let mockFacilitateSessionEnabled: boolean
let mockDefaultVotingLimit: number
let mockIsReady: boolean
let mockSecondsLeft: number
const mockUpdateBoardControls = jest.fn()
const mockUpdateBoardControlsAndResetVotes = jest.fn()
const mockRemoveVoteSubmission = jest.fn()

jest.mock('@/hooks/use-channel-state', () => ({
  useBoardControlsLiveMap: () => ({
    isReady: mockIsReady,
    boardControls: mockControls,
    voteSubmissions: mockSubmissions,
    updateBoardControls: mockUpdateBoardControls,
    updateBoardControlsAndResetVotes: mockUpdateBoardControlsAndResetVotes,
    setVoteSubmission: jest.fn(),
    removeVoteSubmission: mockRemoveVoteSubmission,
  }),
}))

jest.mock('@/providers/retro-board/board-settings', () => ({
  isFacilitateSessionAvailable: jest.requireActual(
    '@/providers/retro-board/board-settings/utils',
  ).isFacilitateSessionAvailable,
  useBoardSettings: () => ({
    settings: {
      facilitatorMode: {
        enabled: mockFacilitatorModeEnabled,
        subsettings: {
          facilitateSession: { enabled: mockFacilitateSessionEnabled },
        },
      },
      timer: { subsettings: { defaultDuration: { value: 300 } } },
      voting: {
        subsettings: {
          votingMode: { choice: 'MULTI' },
          limit: { value: mockDefaultVotingLimit },
        },
      },
    },
  }),
}))

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))

const mockNoop = () => {}

jest.mock('@/hooks/use-countdown-timer', () => ({
  useCountdownTimer: () => ({
    formatted: '05:00',
    isRunning: false,
    start: mockNoop,
    pause: mockNoop,
    setSeconds: mockNoop,
    secondsLeft: mockSecondsLeft,
  }),
}))

jest.mock('@/hooks/use-music', () => ({
  useMusic: () => ({
    musicRef: { current: undefined },
    dingRef: { current: undefined },
    tickingRef: { current: undefined },
    isPlaying: false,
    startMusic: mockNoop,
    pauseMusic: mockNoop,
    changeTrackById: mockNoop,
    selectedTrackOption: { id: 'track', label: 'Track' },
    startTicking: mockNoop,
    stopTicking: mockNoop,
    playDing: mockNoop,
  }),
}))

jest.mock('@/hooks/use-voting', () => ({
  useVoting: () => ({
    votes: [],
    uncountedPicks: 0,
    hasVoted: false,
    canVote: true,
    isSubmitting: false,
    submitFailed: false,
    addMyVote: mockNoop,
    removeMyVote: mockNoop,
    clearMyVotes: mockNoop,
    submitVotes: async () => {},
  }),
}))

let actions: RetroBoardControlsActions

/** The countdown is at 0, the board's timer not over yet. */
function endTimer() {
  mockSecondsLeft = 0
  mockControls.timer = {
    startedAt: Date.now() - 60_000,
    remaining: 60,
    isPlaying: true,
    isCompleted: false,
  }
  mockControls.music = { isPlaying: true, shouldPlay: true, trackId: 'track' }
}

function Actions() {
  actions = useBoardControlsActions(a => a)
  return <></>
}

const OPEN_VOTING: RetroBoardControls['voting'] = {
  state: VotingState.OPEN,
  mode: VotingMode.MULTI,
  limit: 3,
  results: {},
}

// A fresh element each time, so a rerender re-runs the provider (and its
// board read) rather than bailing out on identical props.
const tree = () => (
  <RetroBoardControlsProvider boardId='board'>
    <Actions />
  </RetroBoardControlsProvider>
)

function setup() {
  const view = render(tree())
  // Every write the provider makes on mount (default syncing etc.) is noise
  // for these tests; only the action under test should be recorded.
  mockUpdateBoardControls.mockClear()
  mockUpdateBoardControlsAndResetVotes.mockClear()
  return { rerender: () => view.rerender(tree()) }
}

describe('providers/retro-board/controls/provider', () => {
  beforeEach(() => {
    mockUpdateBoardControls.mockReset()
    mockUpdateBoardControlsAndResetVotes.mockReset()
    mockRemoveVoteSubmission.mockReset().mockImplementation(async () => {})
    mockSubmissions = { ann: ['card-1'] }
    mockIsReady = true
    mockSecondsLeft = 300
    mockFacilitatorModeEnabled = true
    mockFacilitateSessionEnabled = true
    mockDefaultVotingLimit = 3
    mockControls = {
      timer: {
        startedAt: undefined,
        remaining: 300,
        isPlaying: false,
        isCompleted: false,
      },
      music: { shouldPlay: false, isPlaying: false, trackId: undefined },
      voting: OPEN_VOTING,
      facilitatorMode: { isActive: false, skippedIds: [] },
      guided: { isActive: false, phase: GuidedPhase.REFLECT },
      chosenFacilitatorId: 'me',
    }
  })

  it.each([
    { mayBeGuided: true, isReady: false, expected: true },
    { mayBeGuided: true, isReady: true, expected: false },
    { mayBeGuided: false, isReady: false, expected: false },
  ])(
    'may be reflecting until the live state says so: %j',
    ({ mayBeGuided, isReady, expected }) => {
      mockIsReady = isReady
      let mayBeReflecting: boolean | undefined
      function State() {
        mayBeReflecting = useBoardControlsState(s => s.mayBeReflecting)
        return <></>
      }

      render(
        <RetroBoardControlsProvider boardId='board' mayBeGuided={mayBeGuided}>
          <State />
        </RetroBoardControlsProvider>,
      )

      expect(mayBeReflecting).toBe(expected)
    },
  )

  it('writes nothing when the timer gets to 0', () => {
    mockSecondsLeft = 0

    render(tree())

    expect(mockUpdateBoardControls).not.toHaveBeenCalled()
  })

  it.each([
    ['another minute runs', () => actions.addOneMinute(), 60],
    ['another time runs', () => actions.setSeconds(120), 120],
    ['Play starts the usual time', () => actions.togglePlay(), 300],
  ])('at 0, %s with the music', (_, press, remaining) => {
    endTimer()
    setup()

    press()

    expect(mockUpdateBoardControls).toHaveBeenCalledWith(
      expect.objectContaining({
        timer: expect.objectContaining({
          isPlaying: true,
          remaining,
          startedAt: expect.any(Number),
        }),
        music: expect.objectContaining({ isPlaying: true, shouldPlay: true }),
      }),
    )
  })

  it('leaves the music off when someone picks a track at 0', () => {
    endTimer()
    setup()

    actions.changeTrack({ id: 'jazz', label: 'Jazz' })

    expect(mockUpdateBoardControls).toHaveBeenCalledWith({
      music: { isPlaying: false, shouldPlay: false, trackId: 'jazz' },
    })
  })

  describe('closeVotingAndDiscuss', () => {
    it('closes voting with the latest tally and starts facilitation in one write', () => {
      const { rerender } = setup()
      // Captured the way a confirm modal's onConfirm is, then a vote lands.
      const captured = actions.closeVotingAndDiscuss
      mockSubmissions = { ann: ['card-1'], bob: ['card-1', 'card-2'] }
      rerender()

      captured()

      expect(mockUpdateBoardControls).toHaveBeenCalledTimes(1)
      expect(mockUpdateBoardControls).toHaveBeenCalledWith({
        voting: {
          ...mockControls.voting,
          state: VotingState.CLOSED,
          results: { 'card-1': ['ann', 'bob'], 'card-2': ['bob'] },
        },
        facilitatorMode: { isActive: true, skippedIds: [] },
      })
    })

    it.each([
      ['Facilitator Mode', () => (mockFacilitatorModeEnabled = false)],
      ['Facilitate Session', () => (mockFacilitateSessionEnabled = false)],
    ])('only closes voting when %s is turned off', (_, arrange) => {
      arrange()
      setup()

      actions.closeVotingAndDiscuss()

      expect(mockUpdateBoardControls).toHaveBeenCalledTimes(1)
      expect(mockUpdateBoardControls).toHaveBeenCalledWith({
        voting: {
          ...mockControls.voting,
          state: VotingState.CLOSED,
          results: { 'card-1': ['ann'] },
        },
      })
    })

    it.each([
      [
        'voting has already been closed',
        () =>
          (mockControls = {
            ...mockControls,
            voting: { ...mockControls.voting, state: VotingState.CLOSED },
          }),
      ],
      [
        'a guided session has started',
        () =>
          (mockControls = {
            ...mockControls,
            guided: { isActive: true, phase: GuidedPhase.VOTE },
          }),
      ],
    ])('does nothing once %s', (_, arrange) => {
      const { rerender } = setup()
      const captured = actions.closeVotingAndDiscuss
      arrange()
      rerender()
      mockUpdateBoardControls.mockClear()

      captured()

      expect(mockUpdateBoardControls).not.toHaveBeenCalled()
    })
  })

  describe('closeVoting', () => {
    it('tallies the latest votes from a callback captured earlier', () => {
      const { rerender } = setup()
      const captured = actions.closeVoting
      mockSubmissions = { ann: ['card-1'], bob: ['card-2'] }
      rerender()

      captured()

      expect(mockUpdateBoardControls).toHaveBeenCalledWith({
        voting: {
          ...mockControls.voting,
          state: VotingState.CLOSED,
          results: { 'card-1': ['ann'], 'card-2': ['bob'] },
        },
      })
    })

    it('does nothing once voting is no longer open', () => {
      const { rerender } = setup()
      const captured = actions.closeVoting
      mockControls = {
        ...mockControls,
        voting: { ...mockControls.voting, state: VotingState.IDLE },
      }
      rerender()
      mockUpdateBoardControls.mockClear()

      captured()

      expect(mockUpdateBoardControls).not.toHaveBeenCalled()
    })
  })

  describe('starting a new round of votes', () => {
    it.each([
      ['openVoting', () => actions.openVoting(), VotingState.OPEN],
      ['resetVoting', () => actions.resetVoting(), VotingState.IDLE],
      [
        'entering the guided Vote phase',
        () => actions.setGuidedPhase(GuidedPhase.VOTE),
        VotingState.OPEN,
      ],
      [
        'entering the guided Group phase',
        () => actions.setGuidedPhase(GuidedPhase.GROUP),
        VotingState.IDLE,
      ],
      ['startGuidedRetro', () => actions.startGuidedRetro(), VotingState.IDLE],
    ])(
      '%s replaces the submissions in the same write',
      (_, trigger, votingState) => {
        setup()

        trigger()

        expect(mockUpdateBoardControls).not.toHaveBeenCalled()
        expect(mockUpdateBoardControlsAndResetVotes).toHaveBeenCalledTimes(1)
        expect(
          mockUpdateBoardControlsAndResetVotes.mock.calls[0][0].voting.state,
        ).toBe(votingState)
      },
    )
  })

  describe('endRetro', () => {
    const DISCUSSING = { isActive: true, skippedIds: ['card-1'] }
    const CLOSED_VOTING = {
      ...OPEN_VOTING,
      state: VotingState.CLOSED,
      results: { 'card-1': ['ann'] },
    }

    it.each([
      ['a guided session', { isActive: true, phase: GuidedPhase.DISCUSS }],
      ['a discussion', { isActive: false, phase: GuidedPhase.REFLECT }],
    ])('ends %s, and its vote, in one write', (_, guided) => {
      mockControls = {
        ...mockControls,
        voting: CLOSED_VOTING,
        facilitatorMode: DISCUSSING,
        guided,
      }
      setup()

      actions.endRetro()

      expect(mockUpdateBoardControls).not.toHaveBeenCalled()
      expect(mockUpdateBoardControlsAndResetVotes.mock.calls).toEqual([
        [
          {
            guided: { isActive: false, phase: GuidedPhase.REFLECT },
            voting: { ...CLOSED_VOTING, state: VotingState.IDLE, results: {} },
            facilitatorMode: { isActive: false, skippedIds: [] },
            chosenFacilitatorId: undefined,
          },
        ],
      ])
    })

    it('leaves a vote alone that was opened after someone else ended it', () => {
      mockControls = {
        ...mockControls,
        guided: { isActive: true, phase: GuidedPhase.REFLECT },
      }
      const { rerender } = setup()
      const captured = actions.endRetro
      mockControls = {
        ...mockControls,
        guided: { isActive: false, phase: GuidedPhase.REFLECT },
      }
      rerender()

      captured()

      expect(mockUpdateBoardControlsAndResetVotes).not.toHaveBeenCalled()
    })
  })

  it('leaves a session alone that began while this start waited on the server', async () => {
    const { rerender } = setup()
    const captured = actions.startGuidedRetro
    mockControls = {
      ...mockControls,
      guided: { isActive: true, phase: GuidedPhase.VOTE },
    }
    rerender()

    await captured()

    expect(mockUpdateBoardControlsAndResetVotes).not.toHaveBeenCalled()
  })

  it('tallies the latest submissions when the guided session moves to Discuss', () => {
    const { rerender } = setup()
    const captured = actions.setGuidedPhase
    mockSubmissions = { ann: ['card-1'], bob: ['card-2', 'card-2'] }
    rerender()

    captured(GuidedPhase.DISCUSS)

    expect(mockUpdateBoardControlsAndResetVotes).not.toHaveBeenCalled()
    expect(mockUpdateBoardControls).toHaveBeenCalledWith(
      expect.objectContaining({
        voting: expect.objectContaining({
          state: VotingState.CLOSED,
          results: { 'card-1': ['ann'], 'card-2': ['bob', 'bob'] },
        }),
      }),
    )
  })

  describe('moving the guided session on with a vote setup', () => {
    beforeEach(() => {
      mockControls = {
        ...mockControls,
        voting: { ...OPEN_VOTING, state: VotingState.IDLE },
        guided: { isActive: true, phase: GuidedPhase.GROUP },
      }
    })

    const PICKED = { limit: 4, mode: VotingMode.SINGLE }
    const BOARDS = { limit: OPEN_VOTING.limit, mode: OPEN_VOTING.mode }

    it.each([
      ['the picked setup entering Vote', GuidedPhase.VOTE, PICKED, PICKED],
      [
        'a picked allowance clamped into range',
        GuidedPhase.VOTE,
        { limit: 250, mode: VotingMode.SINGLE },
        { limit: 100, mode: VotingMode.SINGLE },
      ],
      [
        "the board's setup entering Vote without one",
        GuidedPhase.VOTE,
        undefined,
        BOARDS,
      ],
      [
        "the board's setup entering another phase",
        GuidedPhase.GROUP,
        PICKED,
        BOARDS,
      ],
    ])(
      'writes %s, in the phase change itself',
      (_, phase, votingConfig, expected) => {
        setup()

        actions.setGuidedPhase(phase, votingConfig)

        expect(mockUpdateBoardControls).not.toHaveBeenCalled()
        expect(mockUpdateBoardControlsAndResetVotes).toHaveBeenCalledTimes(1)
        expect(
          mockUpdateBoardControlsAndResetVotes.mock.calls[0][0],
        ).toMatchObject({ guided: { phase }, voting: expected })
      },
    )
  })

  it.each([
    [0, 1],
    [250, 100],
  ])(
    'syncs a board-settings default of %i votes per person as %i',
    (setting, limit) => {
      const idle = { ...OPEN_VOTING, state: VotingState.IDLE }
      mockControls = { ...mockControls, voting: idle }
      const { rerender } = setup()

      mockDefaultVotingLimit = setting
      rerender()

      expect(mockUpdateBoardControls).toHaveBeenCalledWith({
        voting: { ...idle, limit },
      })
    },
  )

  describe('undoVoteSubmission', () => {
    it('removes only the current user’s submission', () => {
      setup()

      actions.undoVoteSubmission()

      expect(mockRemoveVoteSubmission).toHaveBeenCalledWith('me')
      expect(mockUpdateBoardControls).not.toHaveBeenCalled()
      expect(mockUpdateBoardControlsAndResetVotes).not.toHaveBeenCalled()
    })

    it('reports a removal that did not get through', async () => {
      mockRemoveVoteSubmission.mockRejectedValue(new Error('offline'))
      setup()

      actions.undoVoteSubmission()

      await new Promise(process.nextTick)
      expect(reportIssue).toHaveBeenCalledWith('vote_undo_failed')
    })
  })
})
