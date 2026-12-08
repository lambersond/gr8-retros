import type { ModalProps } from '../types'

export interface ChooseFacilitatorModalProps extends ModalProps {
  onSelect: (clientId: string) => void
  onRoll: () => void
  candidates: Array<{ id: string; name: string; image: string }>
  /** Disable the roll button (e.g. nobody eligible is on the board). */
  rollDisabled?: boolean
  /** Label for the roll button; defaults to "Roll for Facilitator". */
  rollLabel?: string
  /** Reopens my own dice picker in the running roll; shown when given. */
  onRollMyDie?: () => void
}
