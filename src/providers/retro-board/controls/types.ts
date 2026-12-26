import type { DropdownOption } from '@/components/common'
import type { GuidedPhase, VotingMode, VotingState } from '@/enums'

export type RetroBoardControls = {
  timer: {
    startedAt: number | undefined
    remaining: number | undefined
    isPlaying: boolean
    isCompleted: boolean
  }
  music: {
    shouldPlay: boolean
    isPlaying: boolean
    trackId: string | undefined
  }
  voting: {
    state: VotingState
    mode: VotingMode
    limit: number
    results: Record<string, string[]>
    /**
     * New each time the vote submissions start over (opened, reset, guided
     * phase change), so a late automatic action can tell its round is over.
     * Unset on boards whose submissions haven't started over since it existed.
     */
    roundId?: string
    /**
     * Legacy: where tabs still running the code from before the vote
     * submissions map (open across a deploy) put their votes. Only read to
     * count those votes alongside the map, and emptied whenever the
     * submissions start over.
     */
    collectedVotes?: VoteSubmissions
  }
  facilitatorMode: {
    isActive: boolean
    skippedIds: string[]
    /** The item last gone back to; first in the queue while it waits there. */
    returnedId?: string
    /** Items brought back by hand, which the filter no longer leaves out. */
    addedIds?: string[]
  }
  guided: {
    isActive: boolean
    phase: GuidedPhase
  }
  chosenFacilitatorId: string | undefined
}

/**
 * The votes-per-person allowance and single/multi mode the session lead picks
 * when a guided session moves into its Vote phase.
 */
export type GuidedVotingConfig = Pick<
  RetroBoardControls['voting'],
  'limit' | 'mode'
>

/**
 * Who has cast their votes in the current round: user id -> the ids of the
 * cards/groups they voted for (an id repeats when multi-mode allows it).
 * Kept apart from the board controls, one key per person, so concurrent votes
 * never overwrite each other or the rest of the board.
 */
export type VoteSubmissions = Record<string, string[]>

export type RetroBoardControlsState = {
  boardControls: RetroBoardControls
  /** The shared controls have loaded; until then changes to them are lost. */
  isReady: boolean
  /** Until they have: whether people may be writing cards on their own. */
  mayBeReflecting: boolean
  formatted: string
  isRunning: boolean
  secondsLeft: number
  play: boolean
  musicRef: React.RefObject<HTMLAudioElement | null>
  tickingRef: React.RefObject<HTMLAudioElement | null>
  dingRef: React.RefObject<HTMLAudioElement | null>
  selectedTrackOption: DropdownOption
  /** The local picks until cast; afterwards what was recorded. */
  votes: string[]
  /** How many picks the last vote closed without counting. */
  uncountedPicks: number
  voteSubmissions: VoteSubmissions
  /** The current user's votes are recorded (from shared state). */
  hasVoted: boolean
  canVote: boolean
  isSubmittingVotes: boolean
  /** Casting failed even after a retry; the votes were not recorded. */
  voteSubmitFailed: boolean
}

export type RetroBoardControlsActions = {
  // Timer
  togglePlay: () => void
  reset: () => void
  addOneMinute: () => void
  setSeconds: (seconds: number) => void

  // Music
  toggleMusic: () => void
  changeTrack: (option: DropdownOption) => void

  // Voting - local-level
  addMyVote: (itemId: string) => void
  removeMyVote: (itemId: string) => void
  clearMyVotes: () => void
  submitVotes: () => Promise<void>
  undoVoteSubmission: () => void

  // Voting - board-level
  openVoting: () => void
  closeVoting: () => void
  resetVoting: () => void
  setVotingMode: (mode: VotingMode) => void
  setVotingLimit: (limit: number) => void

  // Facilitator mode
  toggleFacilitatorMode: () => void
  closeVotingAndDiscuss: () => void
  /** Also ends the guided session and clears the votes, for everyone. */
  endRetro: () => void

  // Guided (Parabol-style) mode
  /** Rejects if it could not be shared with the board. */
  startGuidedRetro: () => Promise<void>
  /**
   * `votingConfig` only applies when entering Vote, in the same write that
   * opens the vote.
   */
  setGuidedPhase: (
    phase: GuidedPhase,
    votingConfig?: GuidedVotingConfig,
  ) => void

  /** Settles once Ably applied the write; failures are already reported. */
  updateBoardControls: (updates: Partial<RetroBoardControls>) => Promise<void>
}
