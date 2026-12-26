import { decodeBoardId } from '@/lib/board-id'
import { isChannelName } from '@/lib/channel-name'
import type { TokenParams } from 'ably'
import type { NextRequest } from 'next/server'

const ACCESS_REQUESTS = 'access-requests:'

/**
 * The board to connect to. It arrives encoded, as it is in the address bar.
 *
 * Tabs from before a connection was for one board don't say which, but they are
 * on its page. The referer can go once nobody has such a tab open any more.
 */
export function getAskedBoardId({
  nextUrl,
  headers,
}: Pick<NextRequest, 'nextUrl' | 'headers'>) {
  const encoded =
    nextUrl.searchParams.get('board') ??
    headers.get('referer')?.match(/\/retro\/([^/?#]+)/)?.[1]
  return encoded && decodeBoardId(encoded)
}

/**
 * What a connection can reach: the board it is for, and what becomes of this
 * person's own requests for access.
 */
export function getCapability(
  userId: string,
  boardId?: string,
): TokenParams['capability'] {
  const own = { [`${ACCESS_REQUESTS}${userId}`]: ['subscribe' as const] }
  if (!boardId || !isOneBoard(boardId)) return own

  return { ...own, [boardId]: ['*'] }
}

// People name boards as they like. To Ably `*` and `team:*` are not the name of
// one channel, so such a board works without being live.
function isOneBoard(boardId: string) {
  const isWildcard = boardId.split(':').some(part => part.trim() === '*')
  const isPersonal = boardId.startsWith(ACCESS_REQUESTS)
  return isChannelName(boardId) && !isWildcard && !isPersonal
}
