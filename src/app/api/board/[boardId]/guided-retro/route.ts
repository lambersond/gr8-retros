import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { guidedRetroService } from '@/server/guided-retro'
import type { WithUserUser } from '@/types'

type Context = { params: Promise<{ boardId: string }> }

export const GET = withAccount(
  async (_req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params

    return NextResponse.json(
      await guidedRetroService.getStatus(boardId, user.id),
    )
  },
)

export const POST = withAccount(
  async (_req: NextRequest, { params }: Context, user: WithUserUser) => {
    const { boardId } = await params
    const status = await guidedRetroService.start(boardId, user.id)

    return NextResponse.json(status, {
      status: status.access === 'used-up' ? 403 : 200,
    })
  },
)
