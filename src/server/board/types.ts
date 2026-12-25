import type { PaymentTier } from '@/enums'
import type { BoardAccessSettings } from '@/server/board-access/types'

export interface CreateBoardProps {
  boardName: string
  ownerId: string
  isCanvas?: boolean
}

/** What decides who can open a board and what its plan is. */
export type BoardWithAccess = {
  id: string
  name: string | null
  settings:
    | (Omit<BoardAccessSettings, 'members'> & {
        id: string
        members: {
          role: string
          user: { id: string; paymentTier: PaymentTier }
        }[]
      })
    | null
}
