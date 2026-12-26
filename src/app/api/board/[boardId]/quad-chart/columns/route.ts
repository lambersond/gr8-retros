import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { canvasService } from '@/server/canvas'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

/** Switches everyone to the columns, with one for each quadrant of the chart. */
export const POST = withAccount(
  async (_req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    if (await canvasService.turnQuadrantsIntoColumns(boardId, user.id)) {
      return NextResponse.json({ success: true })
    }
    return NextResponse.json({ error: 'No quad chart is on' }, { status: 409 })
  },
)
