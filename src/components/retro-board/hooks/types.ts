import type {
  CanvasCard,
  NoteColor,
  NoteEdit,
  Point,
} from '@/utils/canvas/types'

/** Where a card or group is in its column. */
export type ColumnPlace = {
  kind: 'card' | 'group'
  id: string
  position: number
}

/** Something on its way to the server, which can take a few tries. */
export type Outgoing<T> = { value: T; hasFailed: boolean }

/** Notes this person has added that aren't saved yet, and adding more. */
export type NewNotes = {
  unsaved: CanvasCard[]
  hasFailed: boolean
  addNotes: (contents: string[], spots: Point[], color?: NoteColor) => void
  retry: () => void
}

/** What this person has changed notes to that isn't saved yet, by card. */
export type NoteEdits = {
  edited: Record<string, NoteEdit>
  hasFailed: boolean
  edit: (cardId: string, content: string) => void
  retry: () => void
}
