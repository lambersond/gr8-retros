import { useCallback } from 'react'
import { useDice } from '@/hooks/dice'
import { reportIssue } from '@/utils/telemetry'

/** Plays a roll on the dice tray; the animation is cosmetic, so best effort. */
export function useAnimateRoll() {
  const { roll } = useDice()

  return useCallback(
    (notation: string, color?: string) => {
      Promise.resolve(roll(notation, { themeColor: color })).catch(() =>
        reportIssue('dice_animation_failed'),
      )
    },
    [roll],
  )
}
