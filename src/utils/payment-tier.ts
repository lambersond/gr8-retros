import { PaymentTier } from '@/enums'

/** Supporter and up: whoever isn't on a free account. */
export const isPaidTier = (tier?: PaymentTier | null) =>
  !!tier && tier !== PaymentTier.FREE

/** Whether a plan is running. Stripe goes on knowing someone who cancelled. */
export const hasSubscription = (
  user:
    | {
        paymentTier?: PaymentTier | null
        stripeCustomerId?: string | null
      }
    | null
    | undefined,
) => !!user?.stripeCustomerId && isPaidTier(user.paymentTier)
