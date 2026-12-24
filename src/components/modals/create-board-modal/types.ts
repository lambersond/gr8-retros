import type { ModalProps } from '../types'

export interface CreateBoardModalProps extends ModalProps {
  onSubmit?: (data: { boardId: string }) => Promise<void>
  /** Undefined for someone whose plan includes guided retros. */
  guidedRetrosLeft?: number
  includesCanvas?: boolean
}
