import { hasSubscription } from './payment-tier'
import { PaymentTier } from '@/enums'

describe('utils/payment-tier', () => {
  it.each([
    ['has one while they pay', PaymentTier.SUPPORTER, 'cus_1', true],
    ['has none after cancelling', PaymentTier.FREE, 'cus_1', false],
    [
      'has none when their plan was a gift',
      PaymentTier.BELIEVER,
      undefined,
      false,
    ],
  ])('someone %s', (_, paymentTier, stripeCustomerId, expected) => {
    expect(hasSubscription({ paymentTier, stripeCustomerId })).toBe(expected)
  })
})
