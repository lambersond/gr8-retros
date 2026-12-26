import { isPaidTier } from '@/utils/payment-tier'
import type { PaymentTier } from '@/enums'

/** Whether a plan comes with Board Canvas. */
export const includesCanvas = (tier?: PaymentTier | null) => isPaidTier(tier)
