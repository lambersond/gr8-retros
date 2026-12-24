export function formatVoteCount(count: number) {
  return count === 1 ? '1 vote' : `${count} votes`
}
