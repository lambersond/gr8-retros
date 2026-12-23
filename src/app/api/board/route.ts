import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { boardService } from '@/server/board'
import type { WithUserUser } from '@/types'

export const POST = withAccount(
  async (req: NextRequest, _: any, user: WithUserUser) => {
    const body = await req.json()

    const newBoard = await boardService.createBoard({
      boardName: body.boardName,
      ownerId: user.id,
      isGuided: body.isGuided === true,
    })

    return NextResponse.json(newBoard)
  },
)
