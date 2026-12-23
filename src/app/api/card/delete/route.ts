import { type NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { boardAccessService } from '@/server/board-access'
import { cardService } from '@/server/card'
import type { WithUserUser } from '@/types'

export const DELETE = withUser(
  async (req: NextRequest, _context: unknown, user: WithUserUser) => {
    const body = await req.json()
    await boardAccessService.requireCardAccess([body.cardId], user.id)

    const deletedCard = await cardService.deleteCardById(body.cardId, user.id)

    return NextResponse.json(deletedCard)
  },
)
