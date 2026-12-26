import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

/** Switches everyone to the columns, with one for each group on the canvas. */
export const POST = withAccount(
  async (_req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    await canvasService.turnIntoColumns(boardId, user.id)

    return NextResponse.json({ success: true })
  },
)
