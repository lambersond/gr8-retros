export type NotesBoard = {
  id: string
  name: string
  isCanvas: boolean
  /** Notes don't say who wrote them. */
  isAnonymous: boolean
  /** The canvas's owner has no plan any more. */
  isLocked: boolean
}

export type MyNote = {
  id: string
  content: string
  status: 'sending' | 'failed' | 'sent'
}

export type NoteFormProps = {
  draft: string
  onChange: (draft: string) => void
  onSend: (notes: string[]) => void
}
