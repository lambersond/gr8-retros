import type { ModalProps } from '../types'

export interface DiceColorPickerModalProps extends ModalProps {
  onRoll: (color: string) => void
  /** Explicitly not rolling this time (shown as DNR). */
  onSkip: () => void
  /** Closed without answering (backdrop, X or Cancel); can be reopened. */
  onDismiss: () => void
}
