import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import { deletedNotesSchema, notesSchema } from '@/server/canvas/schemas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

export const POST = withUser(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const notes = notesSchema.safeParse(await req.json())
    if (!notes.success) {
      return NextResponse.json({ error: 'Invalid notes' }, { status: 400 })
    }

    const cards = await canvasService.addNotes({
      boardId,
      creatorId: user.id,
      creatorName: user.name,
      notes: notes.data,
    })
    return NextResponse.json(cards)
  },
)

export const DELETE = withUser(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const notes = deletedNotesSchema.safeParse(await req.json())
    if (!notes.success) {
      return NextResponse.json({ error: 'Invalid notes' }, { status: 400 })
    }

    const deleted = await canvasService.deleteNotes({
      boardId,
      creatorId: user.id,
      ...notes.data,
    })
    return NextResponse.json(deleted)
  },
)
