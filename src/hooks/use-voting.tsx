import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { VotingMode, VotingState } from '@/enums'
import { reportIssue } from '@/utils/telemetry'

// The retry waits 300–800 ms, at random, so that writes rejected together
// (e.g. by the channel's rate limit) don't all come straight back together.
// Timers drop a fraction of a millisecond, so the jitter is a whole number
// of them; otherwise 800 ms could never be reached.
const RETRY_MIN_DELAY_MS = 300
const RETRY_JITTER_MS = 500

const waitBeforeRetry = () =>
  new Promise<void>(resolve => {
    const jitter = Math.round(Math.random() * RETRY_JITTER_MS)
    setTimeout(resolve, RETRY_MIN_DELAY_MS + jitter)
  })

// One attempt at the write: 'recorded'; 'skipped' when the write found its
// round already over and wrote nothing; or 'rejected', which is reported.
async function attemptWrite(write: () => Promise<boolean>, attempt: number) {
  try {
    return (await write()) ? 'recorded' : 'skipped'
  } catch {
    reportIssue('vote_submit_failed', { attempt })
    return 'rejected'
  }
}

// Tries a rejected write once more (e.g. after a dropped connection or a rate
// limit), after a short wait and only if `isStillCurrent()` holds by then.
// Resolves how the write ended.
async function writeWithRetry(
  write: () => Promise<boolean>,
  isStillCurrent: () => boolean,
) {
  const outcome = await attemptWrite(write, 1)
  if (outcome !== 'rejected') return outcome
  await waitBeforeRetry()
  return isStillCurrent() ? attemptWrite(write, 2) : 'skipped'
}

/**
 * The current user's votes. Picks stay local until cast; whether they are
 * cast comes from the shared submissions (`submitted`), so another tab, a
 * refresh or a write that never landed are all reflected.
 */
export function useVoting({
  state,
  roundId,
  mode,
  limit,
  submitted,
  isCounted,
  onSubmit,
}: Readonly<{
  state: VotingState
  /** Which set of submissions is current; new each time they start over. */
  roundId: string | undefined
  mode: VotingMode
  limit: number
  /** What the shared state holds for this user; undefined until they cast. */
  submitted: string[] | undefined
  /** The published results include this user's votes. */
  isCounted: boolean
  /**
   * Writes the votes into the submissions of `roundId`, the round they were
   * cast in. Resolves false, writing nothing, when the shared state has
   * already moved on to another round.
   */
  onSubmit: (votes: string[], roundId: string | undefined) => Promise<boolean>
}>) {
  const [picks, setPicks] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitFailed, setSubmitFailed] = useState(false)
  const [uncountedPicks, setUncountedPicks] = useState(0)
  const [round, setRound] = useState({ state, roundId })

  // Leaving an open vote (closed, reset, the guided phase moved on) or the
  // submissions starting over ends the round: drop the picks and any failure
  // from it. When it closed without them, keep how many there were. That goes
  // by the results, not by whether the votes were cast: a cast can arrive just
  // after the count.
  const startedOver = round.roundId !== roundId
  if (round.state !== state || startedOver) {
    setRound({ state, roundId })
    const closedWithoutThem = state === VotingState.CLOSED && !isCounted
    setUncountedPicks(closedWithoutThem ? (submitted ?? picks).length : 0)
    if (state !== VotingState.OPEN || startedOver) {
      setPicks([])
      setSubmitFailed(false)
    }
  }

  // The round as of the latest render, for what a cast does after a wait.
  const latestRoundRef = useRef({ state, roundId })
  useLayoutEffect(() => {
    latestRoundRef.current = { state, roundId }
  }, [state, roundId])

  const hasVoted = submitted !== undefined
  const canVote = state === VotingState.OPEN && !hasVoted && !isSubmitting

  const addMyVote = useCallback(
    (itemId: string) => {
      if (!canVote) return

      setPicks(prev => {
        if (prev.length >= limit) return prev
        // In SINGLE mode, prevent duplicate card selections.
        if (mode === VotingMode.SINGLE && prev.includes(itemId)) return prev
        return [...prev, itemId]
      })
    },
    [canVote, limit, mode],
  )

  const removeMyVote = useCallback(
    (itemId: string) => {
      if (!canVote) return
      setPicks(prev => prev.filter(id => id !== itemId))
    },
    [canVote],
  )

  const clearMyVotes = useCallback(() => {
    setPicks([])
    setUncountedPicks(0)
    setSubmitFailed(false)
  }, [])

  // The cast belongs to the round it was made in: once that round is over,
  // neither the retry nor a "not recorded" notice may land in the next one.
  // The rendered round can lag behind the shared state, so the write checks
  // the round as well (see onSubmit).
  const submitVotes = useCallback(async () => {
    if (!canVote) return
    const isCastRound = () =>
      latestRoundRef.current.state === VotingState.OPEN &&
      latestRoundRef.current.roundId === roundId
    setIsSubmitting(true)
    setSubmitFailed(false)
    const outcome = await writeWithRetry(
      () => onSubmit(picks, roundId),
      isCastRound,
    )
    setIsSubmitting(false)
    setSubmitFailed(outcome === 'rejected' && isCastRound())
  }, [canVote, roundId, picks, onSubmit])

  return {
    votes: submitted ?? picks,
    uncountedPicks,
    hasVoted,
    canVote,
    isSubmitting,
    submitFailed,
    addMyVote,
    removeMyVote,
    clearMyVotes,
    submitVotes,
  }
}
