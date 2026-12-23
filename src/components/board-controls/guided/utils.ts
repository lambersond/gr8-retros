import {
  describeFreeGuidedRetros,
  includesGuidedRetros,
} from '@/utils/guided-retros'
import type { PaymentTier } from '@/enums'
import type { GuidedRetroStatus } from '@/server/guided-retro/types'

/**
 * A paid board follows its Guided Mode setting. That is locked on a free one,
 * where people have their free guided retros instead.
 */
export const isGuidedRetroAvailable = (
  isEnabled: boolean,
  boardTier?: PaymentTier,
) => isEnabled || !includesGuidedRetros(boardTier)

/** What to say under the start button; nothing when there's nothing to count. */
export function getStartHint(status?: GuidedRetroStatus): string | undefined {
  switch (status?.access) {
    case 'free':
    case 'used-up': {
      return describeFreeGuidedRetros(status.remaining)
    }
    case 'restart': {
      return 'Starting again here won’t use another one'
    }
    default: {
      return undefined
    }
  }
}
