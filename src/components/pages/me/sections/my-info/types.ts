import type { PaymentTier } from '@/enums'

export type MyInfoProps = {
  myInfo: Promise<{
    id: string
    email: string
    name: string | null
    image: string | null
    paymentTier: PaymentTier
    stripeCustomerId: string | null
  } | null>
  /** Undefined for someone whose plan includes guided retros. */
  guidedRetrosLeft: Promise<number | undefined>
}
