import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { boardInviteService } from '@/server/board-invite'
import { boardPath } from '@/utils/board-url'

export const GET = withAccount(
  async (
    req: NextRequest,
    { params }: { params: Promise<{ tokenId: string }> },
    user: { id: string; name: string },
  ) => {
    const { tokenId } = await params

    const boardId = await boardInviteService.acceptBoardInvite(tokenId, user.id)

    return NextResponse.redirect(new URL(boardPath(boardId), req.url))
  },
)
