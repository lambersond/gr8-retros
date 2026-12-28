import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GuidedPhase, VotingMode, VotingState } from '@/enums'
import { useLiveObjectsRoot } from '@/hooks/use-live-objects-root'
import {
  clampVotingLimit,
  timerEndsAt,
  withoutEndedTimer,
} from '@/providers/retro-board/controls/utils'
import { toWritePromise } from '@/utils/live-object-writes'
import { createLiveMap } from '@/utils/live-objects'
import { reportIssue } from '@/utils/telemetry'
import type {
  RetroBoardControls,
  VoteSubmissions,
} from '@/providers/retro-board/controls/types'
import type { LivePath } from '@/types/live-objects'

const BOARD_CONTROLS_KEY = 'boardControlsV5'
// A LiveMap of user id -> card ids. Each person only writes their own key, so
// concurrent votes never overwrite each other or the board controls.
const VOTE_SUBMISSIONS_KEY = 'voteSubmissionsV1'
// Leaves the countdown on screen time to get to 0 and ring.
const TIMER_END_DELAY_MS = 500

const DEFAULT_BOARD_CONTROLS: RetroBoardControls = {
  timer: {
    startedAt: undefined,
    remaining: undefined,
    isPlaying: false,
    isCompleted: false,
  },
  music: {
    shouldPlay: false,
    isPlaying: false,
    trackId: undefined,
  },
  voting: {
    state: VotingState.IDLE,
    mode: VotingMode.SINGLE,
    limit: 0,
    results: {},
  },
  facilitatorMode: {
    isActive: false,
    skippedIds: [],
  },
  guided: {
    isActive: false,
    phase: GuidedPhase.REFLECT,
  },
  chosenFacilitatorId: undefined,
}

function readBoardControls(root: LivePath): RetroBoardControls {
  const controls = root.get(BOARD_CONTROLS_KEY).compact()
  return withoutEndedTimer(
    (controls as RetroBoardControls | undefined) ?? DEFAULT_BOARD_CONTROLS,
  )
}

function readVoteSubmissions(root: LivePath): VoteSubmissions {
  const submissions = root.get(VOTE_SUBMISSIONS_KEY).compact()
  return (submissions as VoteSubmissions | undefined) ?? {}
}

// Creates whichever of the two keys a new (or pre-votes-map) board lacks.
// Votes a board already holds in voting.collectedVotes stay there: they are
// counted from there (see voteSubmissions in the hook), so they keep following
// the tabs that still write them.
async function initializeMissingKeys(
  root: LivePath,
  initialControls: RetroBoardControls,
) {
  const hasControls = root.get(BOARD_CONTROLS_KEY).compact() !== undefined
  const hasSubmissions = root.get(VOTE_SUBMISSIONS_KEY).compact() !== undefined
  if (hasControls && hasSubmissions) return

  await root.batch(context => {
    // collectedVotes: {} keeps tabs still on the pre-deploy code working on
    // boards seeded by new code: they read and tally that field directly.
    if (!hasControls) {
      context.set(BOARD_CONTROLS_KEY, {
        ...initialControls,
        voting: { ...initialControls.voting, collectedVotes: {} },
      })
    }
    if (!hasSubmissions) context.set(VOTE_SUBMISSIONS_KEY, createLiveMap())
  })
}

function errorCode(error: unknown) {
  const code = (error as { code?: unknown } | undefined)?.code
  return typeof code === 'number' ? code : undefined
}

// Reports a failed board-controls write once, here, and hands the write back
// so callers that care can await it. The attached handler keeps callers that
// fire and forget from raising unhandled rejections.
function reportFailedWrite(
  write: Promise<void>,
  updates: Partial<RetroBoardControls>,
  resetsVotes: boolean,
) {
  write.catch((error: unknown) => {
    reportIssue('board_controls_write_failed', {
      keys: Object.keys(updates).toSorted().join(','),
      resetsVotes,
      code: errorCode(error),
    })
  })
  return write
}

export function useBoardControlsLiveMap({
  channelName,
  defaultTimerDuration = 300,
  defaultVotingMode = VotingMode.MULTI,
  defaultVotingLimit = 3,
}: Readonly<{
  channelName: string
  defaultTimerDuration?: number
  defaultVotingMode?: VotingMode
  defaultVotingLimit?: number
}>) {
  const { root, error: rootError } = useLiveObjectsRoot(channelName)
  const [boardControls, setBoardControls] = useState<RetroBoardControls>(
    DEFAULT_BOARD_CONTROLS,
  )
  const [mapSubmissions, setMapSubmissions] = useState<VoteSubmissions>({})
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState<Error>()
  // Only seeds a board that has no controls yet; later changes to the board
  // settings reach the controls through the provider instead.
  const initialControlsRef = useRef<RetroBoardControls>({
    ...DEFAULT_BOARD_CONTROLS,
    timer: { ...DEFAULT_BOARD_CONTROLS.timer, remaining: defaultTimerDuration },
    voting: {
      ...DEFAULT_BOARD_CONTROLS.voting,
      mode: defaultVotingMode,
      limit: clampVotingLimit(defaultVotingLimit),
    },
  })

  useEffect(() => {
    if (!root) return
    let isCurrent = true

    const subscriptions = [
      root.get(BOARD_CONTROLS_KEY).subscribe(() => {
        setBoardControls(readBoardControls(root))
      }),
      root.get(VOTE_SUBMISSIONS_KEY).subscribe(() => {
        setMapSubmissions(readVoteSubmissions(root))
      }),
    ]

    initializeMissingKeys(root, initialControlsRef.current)
      .catch((error_: Error) => {
        reportIssue('board_controls_init_failed', { code: errorCode(error_) })
        if (isCurrent) setError(error_)
      })
      .finally(() => {
        if (!isCurrent) return
        setBoardControls(readBoardControls(root))
        setMapSubmissions(readVoteSubmissions(root))
        setIsReady(true)
      })

    return () => {
      isCurrent = false
      for (const subscription of subscriptions) subscription.unsubscribe()
    }
  }, [root])

  const endsAt = timerEndsAt(boardControls.timer)
  useEffect(() => {
    if (!root || endsAt === undefined) return
    // One long timeout would be late after the computer has slept.
    const interval = setInterval(() => {
      if (Date.now() < endsAt + TIMER_END_DELAY_MS) return
      setBoardControls(readBoardControls(root))
    }, TIMER_END_DELAY_MS)
    return () => clearInterval(interval)
  }, [root, endsAt])

  // A tab still running the code from before voteSubmissionsV1 (open across
  // a deploy) casts into voting.collectedVotes instead of the map. Its votes
  // count too, for tallies, "has voted" and the roster alike: whoever the map
  // has nothing from is taken from there; for anyone in both, the map wins.
  const legacyVotes = boardControls.voting.collectedVotes
  const voteSubmissions = useMemo(
    () => ({ ...legacyVotes, ...mapSubmissions }),
    [legacyVotes, mapSubmissions],
  )

  const updateBoardControls = useCallback(
    (updates: Partial<RetroBoardControls>) => {
      if (!root) return Promise.resolve()
      const write = toWritePromise(() =>
        root.set(BOARD_CONTROLS_KEY, {
          ...readBoardControls(root),
          ...updates,
        }),
      )
      return reportFailedWrite(write, updates, false)
    },
    [root],
  )

  // Writes the board controls and starts an empty set of vote submissions in
  // ONE message, so everyone sees the round change at once. A vote cast just
  // before it lands on the replaced map, where nobody reads it any more. The
  // new voting.roundId names the new map, so a retry still on its way from
  // the previous round can tell that its round is over. The votes of tabs
  // still on the old code (voting.collectedVotes) are emptied in the same
  // write, so none of them carries into the new round, nor into an old tab's
  // tally of it.
  const updateBoardControlsAndResetVotes = useCallback(
    (updates: Partial<RetroBoardControls>) => {
      if (!root) return Promise.resolve()
      const write = toWritePromise(() => {
        const next = { ...readBoardControls(root), ...updates }
        next.voting = {
          ...next.voting,
          roundId: crypto.randomUUID(),
          collectedVotes: {},
        }
        return root.batch(context => {
          context.set(BOARD_CONTROLS_KEY, next)
          context.set(VOTE_SUBMISSIONS_KEY, createLiveMap())
        })
      })
      return reportFailedWrite(write, updates, true)
    },
    [root],
  )

  // A person's vote only ever touches their own key: never the voting state,
  // results or anything else on the board. It only lands in the round it was
  // cast in (`roundId`, undefined on boards that never started over): once
  // the shared voting.roundId has moved on, even if no render has shown it
  // yet, nothing is written and it resolves false. The round id and the
  // submissions map are replaced in one batch, so a matching id means the
  // path below still leads to that round's map.
  const setVoteSubmission = useCallback(
    async (userId: string, cardIds: string[], roundId: string | undefined) => {
      if (!root) throw new Error('Board controls have not loaded yet')
      // Only into the round the cast was made in, and only while it is open:
      // a close or a new round that this tab hasn't rendered yet wins.
      const { state, roundId: currentRoundId } = readBoardControls(root).voting
      if (state !== VotingState.OPEN || currentRoundId !== roundId) return false
      await root.get(VOTE_SUBMISSIONS_KEY).set(userId, cardIds)
      return true
    },
    [root],
  )

  const removeVoteSubmission = useCallback(
    async (userId: string) => {
      if (!root) throw new Error('Board controls have not loaded yet')
      await root.get(VOTE_SUBMISSIONS_KEY).remove(userId)
    },
    [root],
  )

  return {
    boardControls,
    voteSubmissions,
    isReady,
    error: rootError ?? error,
    updateBoardControls,
    updateBoardControlsAndResetVotes,
    setVoteSubmission,
    removeVoteSubmission,
  }
}
