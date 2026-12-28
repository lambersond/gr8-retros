import Image from 'next/image'
import Link from 'next/link'
import { LinkedAccounts } from './linked-accounts'
import { ManageSubscriptionButton } from './manage-subscription-button'
import { initials } from './utils'
import { PaymentTierBadge } from '@/components/badges'
import { SectionCard } from '@/components/section-card'
import { PaymentTier } from '@/enums'
import { describeFreeGuidedRetros } from '@/utils/guided-retros'
import { hasSubscription } from '@/utils/payment-tier'
import type { MyInfoProps } from './types'

export async function MyInfo({
  myInfo,
  guidedRetrosLeft,
}: Readonly<MyInfoProps>) {
  const [data, retrosLeft] = await Promise.all([myInfo, guidedRetrosLeft])
  const tier = data?.paymentTier || PaymentTier.FREE
  return (
    <SectionCard className='relative flex max-md:flex-wrap items-center gap-5'>
      <div className='relative flex-shrink-0'>
        {data?.image ? (
          <Image
            src={data?.image || '/default-avatar.png'}
            alt='User Avatar'
            className='w-24 h-24 rounded-full mx-auto mb-4'
            width={96}
            height={96}
          />
        ) : (
          <div
            className='w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold ring-2 ring-white/10'
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
          >
            {initials(data?.name)}
          </div>
        )}
      </div>
      <div className='flex-1 min-w-0'>
        <div className='flex items-center gap-2 flex-wrap'>
          <h1 className='text-lg font-semibold text-text-primary truncate'>
            {data?.name}
          </h1>
          <PaymentTierBadge tier={tier} />
        </div>
        <p className='text-sm text-text-secondary truncate mt-0.5'>
          {data?.email}
        </p>
        {retrosLeft !== undefined && (
          <p className='text-sm text-text-secondary mt-0.5'>
            {describeFreeGuidedRetros(retrosLeft)}
          </p>
        )}
        <LinkedAccounts />
      </div>
      {/* A row of its own where it would cover the name. */}
      <div className='flex flex-wrap gap-x-4 gap-y-1 max-md:basis-full md:absolute md:top-4 md:right-4 md:flex-col md:items-end'>
        {!hasSubscription(data) && (
          <Link
            href='/plans'
            className='text-sm text-text-secondary hover:text-text-primary transition-colors'
          >
            View Subscription Levels
          </Link>
        )}
        {/* Also after cancelling: their invoices are there. */}
        {data?.stripeCustomerId && <ManageSubscriptionButton />}
      </div>
    </SectionCard>
  )
}
