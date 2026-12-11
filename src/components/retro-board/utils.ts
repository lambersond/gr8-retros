export function formatVoteCount(count: number) {
  return count === 1 ? '1 vote' : `${count} votes`
}

// The voting limit is the total each person may cast, in single and multi
// mode alike; older boards may still hold a limit below zero.
export function getVotesPerPerson(limit: number) {
  return Math.max(0, limit)
}
