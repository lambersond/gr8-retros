import { useCallback, useState } from 'react'
import { VotingMode, VotingState } from '@/enums'
import { reportIssue } from '@/utils/telemetry'

const SUBMIT_ATTEMPTS = 2

// Tries the write once more when it's rejected (e.g. a dropped connection or
// a rate limit); reports each failed attempt. Resolves whether it got through.
async function writeWithRetry(write: () => Promise<void>) {
  for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
    try {
      await write()
      return true
    } catch {
      reportIssue('vote_submit_failed', { attempt })
    }
  }
  return false
}

/**
 * The current user's votes. Picks stay local until cast; whether they are
 * cast comes from the shared submissions (`submitted`), so another tab, a
 * refresh or a write that never landed are all reflected.
 */
export function useVoting({
  state,
  mode,
  limit,
  submitted,
  onSubmit,
}: Readonly<{
  state: VotingState
  mode: VotingMode
  limit: number
  /** What the shared state holds for this user; undefined until they cast. */
  submitted: string[] | undefined
  onSubmit: (votes: string[]) => Promise<void>
}>) {
  const [picks, setPicks] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitFailed, setSubmitFailed] = useState(false)
  const [roundState, setRoundState] = useState(state)

  // Leaving an open vote (closed, reset, the guided phase moved on) ends the
  // round: drop the picks and any failure from it.
  if (roundState !== state) {
    setRoundState(state)
    if (state !== VotingState.OPEN) {
      setPicks([])
      setSubmitFailed(false)
    }
  }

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

  const submitVotes = useCallback(async () => {
    if (!canVote) return
    setIsSubmitting(true)
    setSubmitFailed(false)
    const recorded = await writeWithRetry(() => onSubmit(picks))
    setIsSubmitting(false)
    setSubmitFailed(!recorded)
  }, [canVote, picks, onSubmit])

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
