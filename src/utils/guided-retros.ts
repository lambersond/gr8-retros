import { FREE_GUIDED_RETROS } from '@/constants/tier-data-limits'
import { isPaidTier } from '@/utils/payment-tier'
import type { PaymentTier } from '@/enums'

/** Whether a plan comes with guided retros. Free accounts get a few to try. */
export const includesGuidedRetros = (tier?: PaymentTier | null) =>
  isPaidTier(tier)

export const describeFreeGuidedRetros = (remaining: number) =>
  `${remaining} of ${FREE_GUIDED_RETROS} free guided retros left`

export const guidedRetroUrl = (boardId: string) =>
  `/api/board/${encodeURIComponent(boardId)}/guided-retro`

const START_REQUEST_KEY = 'guided-retro-start'

/**
 * Has the board start a guided retro itself when this tab opens it. Kept out of
 * the address, where a shared or reopened link could use up someone's retro.
 */
export function requestGuidedStart(boardId: string) {
  globalThis.sessionStorage.setItem(START_REQUEST_KEY, boardId)
}

/** Whether this tab was asked to start one here; only true once. */
export function takeGuidedStartRequest(boardId: string) {
  if (globalThis.sessionStorage.getItem(START_REQUEST_KEY) !== boardId) {
    return false
  }
  globalThis.sessionStorage.removeItem(START_REQUEST_KEY)
  return true
}
