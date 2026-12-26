import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import { quadChartSchema, quadrantSchema } from '@/server/canvas/schemas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

/** Puts a quad chart behind everyone's notes, or takes it away. */
export const PUT = withAccount(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const chart = quadChartSchema.safeParse(await req.json())
    if (!chart.success) {
      return NextResponse.json({ error: 'Invalid chart' }, { status: 400 })
    }

    await canvasService.showQuadChart(boardId, user.id, chart.data.template)
    return NextResponse.json({ success: true })
  },
)

/** Renames one of its quadrants. */
export const PATCH = withAccount(
  async (req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const quadrant = quadrantSchema.safeParse(await req.json())
    if (!quadrant.success) {
      return NextResponse.json({ error: 'Invalid name' }, { status: 400 })
    }

    const { data } = quadrant
    const chart = await canvasService.renameQuadrant(boardId, user.id, data)
    return NextResponse.json({ quadChart: chart })
  },
)
