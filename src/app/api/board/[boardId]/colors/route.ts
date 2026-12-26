import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import { colorsSchema } from '@/server/canvas/schemas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

export const PUT = withUser(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const colors = colorsSchema.safeParse(await req.json())
    if (!colors.success) {
      return NextResponse.json({ error: 'Invalid colors' }, { status: 400 })
    }

    await canvasService.colorNotes(boardId, user.id, colors.data)
    return NextResponse.json({ success: true })
  },
)
