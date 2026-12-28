/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { GET } from './route'
import { PLANS, stripeLink } from '@/constants/plans'
import { PaymentTier } from '@/enums'

let mockUser: object | undefined
jest.mock('@/auth', () => ({
  auth: async () => (mockUser ? { user: mockUser } : undefined),
}))

const SITE = 'https://retros.test'
const LINK = stripeLink(PLANS.get('supporter')!, false)!
const OTHER_SHOP = 'https://buy.stripe.com/abc'
const ANN = { id: 'ann', email: 'ann@retros.test' }

const goOn = async (link: string) => {
  const url = new URL('/api/stripe/redirect', SITE)
  url.searchParams.set('link', link)
  const response = await GET(new NextRequest(url))
  return response.headers.get('location')
}

describe('app/api/stripe/redirect GET', () => {
  it.each([
    [
      'the checkout, as themselves',
      { ...ANN, paymentTier: PaymentTier.FREE },
      LINK,
      `${LINK}?prefilled_email=ann%40retros.test&client_reference_id=ann`,
    ],
    [
      'their account if they already pay',
      { ...ANN, paymentTier: PaymentTier.SUPPORTER },
      LINK,
      `${SITE}/me`,
    ],
    ['the plans if they did not sign in', undefined, LINK, `${SITE}/plans`],
    ['the plans, not another shop', ANN, OTHER_SHOP, `${SITE}/plans`],
  ])('sends someone to %s', async (_, user, link, destination) => {
    mockUser = user

    expect(await goOn(link)).toBe(destination)
  })
})
