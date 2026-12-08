import type { VoteSubmissions } from './types'

export function elapsedSeconds(startedAt?: number) {
  if (!startedAt) return 0
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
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

// What a user has cast this round, or undefined while they haven't (an empty
// submission still counts as cast).
export function getVoteSubmission(
  submissions: VoteSubmissions,
  userId: string,
): string[] | undefined {
  return Object.hasOwn(submissions, userId) ? submissions[userId] : undefined
}
