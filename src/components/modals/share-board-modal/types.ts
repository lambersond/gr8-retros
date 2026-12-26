import type { ModalProps } from '../types'

export type ShareBoardModalProps = ModalProps & {
  boardUrl: string
  /** Lets whoever has it join, so it is never on the screen itself. */
  inviteUrl?: string
  /** The page to add notes on from a phone, when everyone is on a canvas. */
  phoneUrl?: string
  isMembersOnly: boolean
  /** Shows the code beside the canvas instead, to leave it there. */
  onShowPhonePanel?: () => void
}

export type CopyButtonProps = {
  icon: React.ElementType
  children: string
  isPrimary?: boolean
  autoFocus?: boolean
  /** Whether it worked. */
  onCopy: () => Promise<boolean>
}
