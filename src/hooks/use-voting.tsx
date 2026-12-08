import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { VotingMode, VotingState } from '@/enums'
import { reportIssue } from '@/utils/telemetry'

// The retry waits 300–800 ms, at random, so that writes rejected together
// (e.g. by the channel's rate limit) don't all come straight back together.
const RETRY_MIN_DELAY_MS = 300
const RETRY_JITTER_MS = 500

const waitBeforeRetry = () =>
  new Promise<void>(resolve => {
    setTimeout(resolve, RETRY_MIN_DELAY_MS + Math.random() * RETRY_JITTER_MS)
  })

// One attempt at the write; reports it when it's rejected.
async function attemptWrite(write: () => Promise<void>, attempt: number) {
  try {
    await write()
    return true
  } catch {
    reportIssue('vote_submit_failed', { attempt })
    return false
  }
}

// Tries the write once more when it's rejected (e.g. a dropped connection or
// a rate limit), after a short wait and only if `isStillCurrent()` holds by
// then. Resolves whether it got through.
async function writeWithRetry(
  write: () => Promise<void>,
  isStillCurrent: () => boolean,
) {
  if (await attemptWrite(write, 1)) return true
  await waitBeforeRetry()
  return isStillCurrent() && attemptWrite(write, 2)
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
  onSubmit,
}: Readonly<{
  state: VotingState
  /** Which set of submissions is current; new each time they start over. */
  roundId: string | undefined
  mode: VotingMode
  limit: number
  /** What the shared state holds for this user; undefined until they cast. */
  submitted: string[] | undefined
  onSubmit: (votes: string[]) => Promise<void>
}>) {
  const [picks, setPicks] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitFailed, setSubmitFailed] = useState(false)
  const [round, setRound] = useState({ state, roundId })

  // Leaving an open vote (closed, reset, the guided phase moved on) or the
  // submissions starting over ends the round: drop the picks and any failure
  // from it.
  const startedOver = round.roundId !== roundId
  if (round.state !== state || startedOver) {
    setRound({ state, roundId })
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
    setSubmitFailed(false)
  }, [])

  // The cast belongs to the round it was made in: once that round is over,
  // neither the retry nor a "not recorded" notice may land in the next one.
  const submitVotes = useCallback(async () => {
    if (!canVote) return
    const isCastRound = () =>
      latestRoundRef.current.state === VotingState.OPEN &&
      latestRoundRef.current.roundId === roundId
    setIsSubmitting(true)
    setSubmitFailed(false)
    const recorded = await writeWithRetry(() => onSubmit(picks), isCastRound)
    setIsSubmitting(false)
    setSubmitFailed(!recorded && isCastRound())
  }, [canVote, roundId, picks, onSubmit])

  return {
    votes: submitted ?? picks,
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
