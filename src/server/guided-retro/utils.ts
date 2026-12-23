import { FREE_GUIDED_RETROS } from '@/constants'
import type { GuidedRetroStatus } from './types'

/** The numbers of the free guided retros someone still has, lowest first. */
export function getUnusedNumbers(
  starts: { freeNumber: number | null }[],
): number[] {
  const usedNumbers = new Set(starts.map(start => start.freeNumber))
  return Array.from(
    { length: FREE_GUIDED_RETROS },
    (_, index) => index + 1,
  ).filter(number => !usedNumbers.has(number))
}

export function getGuidedRetroStatus({
  isIncluded,
  isRestart,
  remaining,
}: {
  isIncluded: boolean
  isRestart: boolean
  remaining: number
}): GuidedRetroStatus {
  if (isIncluded) return { access: 'included', remaining }
  if (isRestart) return { access: 'restart', remaining }

  return { access: remaining > 0 ? 'free' : 'used-up', remaining }
}
