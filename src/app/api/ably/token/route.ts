import * as Ably from 'ably'
import { type NextRequest, NextResponse } from 'next/server'
import { getAskedBoardId, getCapability } from './utils'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { ForbiddenError } from '@/lib/errors'
import { boardAccessService } from '@/server/board-access'

// At most this long after losing their access, someone can still listen. Ably
// asks for the next token in time, which checks their access again.
const TOKEN_LIFETIME_MS = 15 * 60 * 1000

export async function GET(request: NextRequest) {
  const apiKey = process.env.ABLY_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'Missing ABLY_API_KEY' }, { status: 500 })
  }

  const clientId = await getSessionUserIdOrCookie()
  const boardId = getAskedBoardId(request)
  // Ably says who it is connected as when it asks for the next token. It holds on
  // to one for somebody else, but asks again after being refused.
  const connectedAs = request.nextUrl.searchParams.get('clientId')

  try {
    if (connectedAs && connectedAs !== clientId) throw new ForbiddenError()

    const board = boardId
      ? await boardAccessService.requireBoardAccess(boardId, clientId)
      : undefined
    const tokenRequest = await new Ably.Rest(apiKey).auth.createTokenRequest({
      clientId,
      ttl: TOKEN_LIFETIME_MS,
      capability: getCapability(clientId, board?.id),
    })
    return NextResponse.json(tokenRequest)
  } catch (error) {
    // Ably drops the connection on a 403, and keeps it on any other error.
    if (!(error instanceof ForbiddenError)) throw error
    return NextResponse.json({ error: error.message }, { status: 403 })
  }
}
