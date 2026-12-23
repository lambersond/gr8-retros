import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { actionItemService } from '@/server/action-item'
import { boardAccessService } from '@/server/board-access'
import type { WithUserUser } from '@/types'

export const DELETE = withUser(
  async (req: NextRequest, _context: unknown, user: WithUserUser) => {
    const body = await req.json()
    await boardAccessService.requireActionItemAccess(body.actionItemId, user.id)

    await actionItemService.deleteActionItem(body.actionItemId)

    return NextResponse.json({ id: body.actionItemId })
  },
)
