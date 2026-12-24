import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { boardAccessService } from '@/server/board-access'
import { canvasService } from '@/server/canvas'
import { cardService } from '@/server/card'
import type { WithUserUser } from '@/types'

export const POST = withUser(
  async (
    req: NextRequest,
    {
      params,
    }: {
      params: Promise<{
        boardId: string
      }>
    },
    user: WithUserUser,
  ) => {
    const [body, param] = await Promise.all([req.json(), params])
    const board = await boardAccessService.requireBoardAccess(
      param.boardId,
      user.id,
    )
    await canvasService.requireUnlocked(board)

    const newCard = await cardService.createCard({
      boardId: param.boardId,
      content: body.content,
      column: body.type,
      creatorId: user.id,
      creatorName: user.name,
    })

    return NextResponse.json(newCard)
  },
)
