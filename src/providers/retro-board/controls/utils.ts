import { MAX_VOTING_LIMIT, MIN_VOTING_LIMIT } from './constants'
import type { RetroBoardControls, VoteSubmissions } from './types'

export function elapsedSeconds(startedAt?: number) {
  if (!startedAt) return 0
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
}

/** The moment a running timer runs out. */
export function timerEndsAt({
  isPlaying,
  startedAt,
  remaining,
}: RetroBoardControls['timer']) {
  if (!isPlaying || !startedAt || remaining === undefined) return
  return startedAt + remaining * 1000
}

/**
 * Puts back a timer that has run out, and stops its music. Every tab sees this
 * coming, so none of them has to tell the rest. A tab that lost its connection
 * would do so later, with the board controls as it last saw them, and take
 * everyone back to an earlier step of the retro.
 */
export function withoutEndedTimer(
  controls: RetroBoardControls,
): RetroBoardControls {
  const endsAt = timerEndsAt(controls.timer)
  if (endsAt === undefined || Date.now() < endsAt) return controls
  return {
    ...controls,
    timer: {
      isCompleted: true,
      isPlaying: false,
      remaining: undefined,
      startedAt: undefined,
    },
    music: { ...controls.music, shouldPlay: false, isPlaying: false },
  }
}

// Turns the submissions (voter -> the ids they voted for) into results (id ->
// its voters), which is what closing a vote publishes.
export function tallyVotes(submissions: VoteSubmissions) {
  const results: Record<string, string[]> = {}
  for (const [voterId, votes] of Object.entries(submissions)) {
    for (const vote of votes) {
      results[vote] ??= []
      results[vote].push(voterId)
    }
  }
  return results
}

// Whether a closed vote's results include this user's votes.
export function isInResults(results: Record<string, string[]>, userId: string) {
  return Object.values(results).some(voterIds => voterIds.includes(userId))
}

// What a user has cast this round, or undefined while they haven't (an empty
// submission still counts as cast).
export function getVoteSubmission(
  submissions: VoteSubmissions,
  userId: string,
): string[] | undefined {
  return Object.hasOwn(submissions, userId) ? submissions[userId] : undefined
}

// Keeps the votes-per-person allowance a whole number within the supported
// range, whatever was typed or stored before the range existed.
export function clampVotingLimit(limit: number) {
  if (Number.isNaN(limit)) return MIN_VOTING_LIMIT
  return Math.min(
    MAX_VOTING_LIMIT,
    Math.max(MIN_VOTING_LIMIT, Math.round(limit)),
  )
}

// Who runs the session right now: the chosen facilitator while one is set,
// otherwise anyone with the Facilitator role.
export function isSessionLead({
  chosenFacilitatorId,
  userId,
  hasFacilitator,
}: Readonly<{
  chosenFacilitatorId: string | undefined
  userId: string
  hasFacilitator: boolean
}>) {
  return chosenFacilitatorId ? chosenFacilitatorId === userId : hasFacilitator
}
