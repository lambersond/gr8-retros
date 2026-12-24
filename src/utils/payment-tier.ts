import { PaymentTier } from '@/enums'

/** Supporter and up: whoever isn't on a free account. */
export const isPaidTier = (tier?: PaymentTier | null) =>
  !!tier && tier !== PaymentTier.FREE
