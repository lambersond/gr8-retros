import type { ModalProps } from '../types'

export interface UpsertActionItemModalProps extends ModalProps {
  assignableUsers?: {
    id: string
    name: string
    image: string | undefined
  }[]
  defaultContent?: string
  assignedToId?: string
  placeholder?: string
  title?: string
  onDelete?(): void
  /** Rejects when it wasn't saved, which keeps the modal open. */
  onSubmit: (data: ActionItemSubmissionData) => Promise<unknown>
  cardOptions?: { id: string; label: string }[]
  defaultCardId?: string
  cardSelectionLabel?: string
}

export type ActionItemSubmissionData = {
  content: string
  assignedToId?: string
  cardId?: string
}
