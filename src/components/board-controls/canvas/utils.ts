import { includesCanvas } from '@/utils/canvas/plan'
import type { PaymentTier } from '@/enums'

/**
 * Whether there is another view to switch everyone to. The canvas has none of
 * what they would be in the middle of during a vote or a session. The columns
 * are there whatever happens, or people could be stuck on the canvas.
 */
export const canSwitchView = ({
  isCanvas,
  isEnabled,
  boardTier,
  isBusy,
}: {
  isCanvas: boolean
  isEnabled: boolean
  boardTier?: PaymentTier
  isBusy: boolean
}) => isCanvas || (isEnabled && includesCanvas(boardTier) && !isBusy)
