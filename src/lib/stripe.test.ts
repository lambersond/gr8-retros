/**
 * @jest-environment node
 */
import { prismaMock } from '../../jest.setup'
import { handleSubscriptionDeleted } from './stripe'
import type Stripe from 'stripe'

jest.mock('stripe', () => jest.fn())

describe('lib/stripe', () => {
  // Stripe can send the end of the old plan again after they have a new one.
  it('only ends the plan of the customer whose subscription ended', async () => {
    prismaMock.user.updateMany.mockResolvedValue({ count: 0 })

    await handleSubscriptionDeleted({
      customer: 'cus_old',
      metadata: { userId: 'ann' },
    } as unknown as Stripe.Subscription)

    const [args] = prismaMock.user.updateMany.mock.lastCall ?? []
    expect(args?.where).toMatchObject({
      id: 'ann',
      OR: expect.arrayContaining([{ stripeCustomerId: 'cus_old' }]),
    })
  })
})
