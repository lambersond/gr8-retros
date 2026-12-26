const ACCESS_REQUESTS = 'access-requests:'
const CODED = 'coded-board/'

/** Where someone hears what became of their requests for access. */
export const accessRequestsChannel = (userId: string) =>
  `${ACCESS_REQUESTS}${userId}`

/**
 * The name of a board's live channel: the board's own, unless that would mean
 * something else to Ably. Then its characters are written as numbers, so it can't
 * be mistaken for the channel of another board, not even one named like that.
 */
export function boardChannel(boardId: string) {
  if (isChannelName(boardId)) return boardId

  const codes = Array.from(boardId, sign => sign.codePointAt(0)?.toString(36))
  return `${CODED}${codes.join('-')}`
}

function isChannelName(boardId: string) {
  // Ably refuses these, or reads the front as options for another channel.
  const isRefused = /^\s*[[:]|[\r\n]/.test(boardId)
  // These stand for many channels: `*`, `team:*`.
  const isWildcard = boardId.split(':').some(part => part.trim() === '*')
  const isTaken = [ACCESS_REQUESTS, CODED].some(it => boardId.startsWith(it))
  // Ably's React library keeps channels in an object, which has these already:
  // `constructor`.
  const isBuiltIn = boardId in {}
  return !isRefused && !isWildcard && !isTaken && !isBuiltIn
}
