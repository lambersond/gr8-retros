import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import { viewSchema } from '@/server/canvas/schemas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

/** Switches everyone on the board to the canvas or to the columns. */
export const PUT = withAccount(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const view = viewSchema.safeParse(await req.json())
    if (!view.success) {
      return NextResponse.json({ error: 'Invalid view' }, { status: 400 })
    }

    await canvasService.switchView(boardId, user.id, view.data.isCanvas)
    return NextResponse.json({ success: true })
  },
)
