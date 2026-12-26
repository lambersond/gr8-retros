import { canSwitchView } from './utils'
import { PaymentTier } from '@/enums'

const { FREE, SUPPORTER } = PaymentTier

describe('canSwitchView', () => {
  it.each([
    ['to the canvas with a plan', {}, true],
    ['nowhere without one', { boardTier: FREE }, false],
    ['nowhere with the setting off', { isEnabled: false }, false],
    ['nowhere during a vote or a session', { isBusy: true }, false],
    [
      'back to the columns whatever has happened since',
      { isCanvas: true, isEnabled: false, boardTier: FREE, isBusy: true },
      true,
    ],
  ])('leads %s', (_, situation, expected) => {
    const usual = {
      isCanvas: false,
      isEnabled: true,
      boardTier: SUPPORTER,
      isBusy: false,
    }
    expect(canSwitchView({ ...usual, ...situation })).toBe(expected)
  })
})
