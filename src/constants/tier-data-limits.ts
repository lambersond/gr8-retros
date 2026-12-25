import { PaymentTier } from '@/enums'

export const MAX_BOARDS_PER_SUBSCRIPTION = {
  [PaymentTier.FREE]: 3,
  [PaymentTier.SUPPORTER]: 10,
  [PaymentTier.BELIEVER]: 50,
  [PaymentTier.CHAMPION]: 50, // Unlimited boards within their organization
}

/** Guided retros a free account can start, in total. */
export const FREE_GUIDED_RETROS = 3
/** How long starting again on the same board stays free. */
export const GUIDED_RETRO_RESTART_HOURS = 24
/** After this, one is taken to be over. */
export const GUIDED_RETRO_MAX_DAYS = 7

export const MAX_CARD_RETENTION: Record<PaymentTier, number> = {
  [PaymentTier.FREE]: 14,
  [PaymentTier.SUPPORTER]: 30,
  [PaymentTier.BELIEVER]: 90,
  [PaymentTier.CHAMPION]: -1,
}

export const DEFAULT_BOARD_RETENTION_DAYS = 30
export const DEFAULT_CARD_RETENTION_DAYS = 7

export const RETENTION_POLICY = {
  [PaymentTier.FREE]: {
    boardDays: 60,
    defaultCardDays: DEFAULT_CARD_RETENTION_DAYS,
  },
  [PaymentTier.SUPPORTER]: {
    boardDays: 180,
    defaultCardDays: DEFAULT_CARD_RETENTION_DAYS,
  },
  [PaymentTier.BELIEVER]: {
    boardDays: 365,
    defaultCardDays: DEFAULT_CARD_RETENTION_DAYS,
  },
  [PaymentTier.CHAMPION]: {
    boardDays: Infinity,
    defaultCardDays: DEFAULT_CARD_RETENTION_DAYS,
  },
  UNDEFINED: {
    boardDays: DEFAULT_BOARD_RETENTION_DAYS,
    defaultCardDays: DEFAULT_CARD_RETENTION_DAYS,
  },
} as const
