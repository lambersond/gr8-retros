import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

/** Turns a canvas into a board with columns. */
export const POST = withAccount(
  async (_req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    await canvasService.turnIntoColumns(boardId, user.id)

    return NextResponse.json({ success: true })
  },
)
