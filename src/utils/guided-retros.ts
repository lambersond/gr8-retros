import { FREE_GUIDED_RETROS } from '@/constants/tier-data-limits'
import { boardApiPath } from '@/utils/board-url'
import { isPaidTier } from '@/utils/payment-tier'
import type { PaymentTier } from '@/enums'

/** Whether a plan comes with guided retros. Free accounts get a few to try. */
export const includesGuidedRetros = (tier?: PaymentTier | null) =>
  isPaidTier(tier)

export const describeFreeGuidedRetros = (remaining: number) =>
  `${remaining} of ${FREE_GUIDED_RETROS} free guided retros left`

export const guidedRetroUrl = (boardId: string) =>
  boardApiPath(boardId, 'guided-retro')
