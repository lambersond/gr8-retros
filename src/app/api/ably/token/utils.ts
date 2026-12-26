import { decodeBoardId } from '@/lib/board-id'
import { accessRequestsChannel, boardChannel } from '@/lib/channel-name'
import type { TokenParams } from 'ably'
import type { NextRequest } from 'next/server'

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
  const own = { [accessRequestsChannel(userId)]: ['subscribe' as const] }
  return boardId ? { ...own, [boardChannel(boardId)]: ['*'] } : own
}
