import { isGuidedRetroAvailable } from './utils'
import { PaymentTier } from '@/enums'

describe('components/board-controls/guided/utils', () => {
  it.each([
    [PaymentTier.FREE, false, true],
    [PaymentTier.SUPPORTER, false, false],
    [PaymentTier.SUPPORTER, true, true],
  ])('on a %s board with the setting %s: %s', (tier, isEnabled, expected) => {
    expect(isGuidedRetroAvailable(isEnabled, tier)).toBe(expected)
  })
})
