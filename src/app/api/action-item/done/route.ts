import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { actionItemService } from '@/server/action-item'
import { boardAccessService } from '@/server/board-access'
import type { WithUserUser } from '@/types'

export const PUT = withUser(
  async (req: NextRequest, _context: unknown, user: WithUserUser) => {
    const body = await req.json()
    await boardAccessService.requireCanCompleteActionItem(
      body.actionItemId,
      user.id,
    )

    const updatedActionItem = await actionItemService.toggleDoneActionItem(
      body.actionItemId,
      body.isDone,
    )

    return NextResponse.json(updatedActionItem)
  },
)
