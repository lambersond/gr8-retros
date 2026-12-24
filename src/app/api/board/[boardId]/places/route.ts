import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import { placesSchema } from '@/server/canvas/schemas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

export const PUT = withUser(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const places = placesSchema.safeParse(await req.json())
    if (!places.success) {
      return NextResponse.json({ error: 'Invalid places' }, { status: 400 })
    }

    await canvasService.movePlaces(boardId, user.id, places.data)
    return NextResponse.json({ success: true })
  },
)
