/**
 * Who has upvoted a card once someone gave it their upvote or took it back. If
 * it isn't said which, as by a page from before that was sent along, it is the
 * opposite of what it was.
 */
export function withUpvote(
  upvotedBy: string[],
  userId: string,
  isUpvoted = !upvotedBy.includes(userId),
) {
  const others = upvotedBy.filter(id => id !== userId)
  return isUpvoted ? [...others, userId] : others
}
