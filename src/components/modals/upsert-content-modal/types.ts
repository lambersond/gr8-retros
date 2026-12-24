import type { ModalProps } from '../types'

export interface UpsertContentModalProps extends ModalProps {
  /** Rejects when it wasn't saved, which keeps the modal open. */
  onSubmit: (data: string) => Promise<unknown>
  defaultContent?: string
  title?: string
  placeholder?: string
}
