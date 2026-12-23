import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { actionItemService } from '@/server/action-item'
import { boardAccessService } from '@/server/board-access'
import type { WithUserUser } from '@/types'

export const PUT = withUser(
  async (
    req: NextRequest,
    { params }: { params: Promise<any> },
    user: WithUserUser,
  ) => {
    const [body, paramsSettled] = await Promise.all([req.json(), params])

    const { boardId, cardId, actionItemId } = paramsSettled
    await boardAccessService.requireActionItemAccess(actionItemId, user.id)

    const updatedActionItem = await actionItemService.updateActionItemContent({
      boardId,
      cardId,
      actionItemId,
      patch: body,
    })

    return NextResponse.json(updatedActionItem)
  },
)
