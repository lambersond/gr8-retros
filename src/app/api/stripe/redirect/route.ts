import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { PLANS, stripeLink } from '@/constants/plans'
import { isPaidTier } from '@/utils/payment-tier'

export async function GET(req: NextRequest) {
  const session = await auth()
  const link = req.nextUrl.searchParams.get('link')

  // Guard: missing session or link — bounce back to plans
  if (!session?.user || !link) {
    return NextResponse.redirect(new URL('/plans', req.url))
  }

  // The plans page couldn't tell before they signed in. They change their plan
  // from there, and would pay twice here.
  if (isPaidTier(session.user.paymentTier)) {
    return NextResponse.redirect(new URL('/me', req.url))
  }

  // Only to our own checkout: anyone who uses Stripe has links on the same site
  const isOurs = [...PLANS.values()].some(plan =>
    [stripeLink(plan, false), stripeLink(plan, true)].includes(link),
  )
  if (!isOurs) return NextResponse.redirect(new URL('/plans', req.url))

  // Prefill the user's email and ID so Stripe can associate the checkout
  // with their account and the webhook can find them by client_reference_id
  const stripeUrl = new URL(link)
  if (session.user.email) {
    stripeUrl.searchParams.set('prefilled_email', session.user.email)
  }
  if (session.user.id) {
    stripeUrl.searchParams.set('client_reference_id', session.user.id)
  }

  return NextResponse.redirect(stripeUrl.toString())
}
