import { type NextRequest, NextResponse } from 'next/server'
import { BoardRole } from '@/enums'
import { withUser } from '@/lib/auth-handlers'
import { boardAccessService } from '@/server/board-access'
import { cardService } from '@/server/card'
import type { WithUserUser } from '@/types'

export const DELETE = withUser(
  async (
    _req: NextRequest,
    {
      params,
    }: {
      params: Promise<{
        boardId: string
      }>
    },
    user: WithUserUser,
  ) => {
    const { boardId } = await params
    await boardAccessService.requireBoardRole(boardId, user.id, BoardRole.ADMIN)

    const deletedCards = await cardService.deleteCardsByBoardId(boardId)

    return NextResponse.json(deletedCards)
  },
)
