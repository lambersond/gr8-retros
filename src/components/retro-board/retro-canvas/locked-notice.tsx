import { Lock } from 'lucide-react'
import { PaymentTierBadge } from '@/components/badges'
import { PaymentTier } from '@/enums'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'

/** Why nothing can be changed, once the board's owner has no plan any more. */
export function LockedNotice() {
  const { user } = useBoardPermissions()

  return (
    <div
      role='status'
      className='mx-3 mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-text-primary'
    >
      <Lock aria-hidden className='size-4 text-warning' />
      <span>This canvas is locked. Its owner needs the</span>
      <PaymentTierBadge tier={PaymentTier.SUPPORTER} redirectToPlans />
      <span>
        plan or above to add and move notes. Nothing is lost
        {user.hasFacilitator
          ? ', and you can go back to the columns from the board controls.'
          : '.'}
      </span>
    </div>
  )
}
