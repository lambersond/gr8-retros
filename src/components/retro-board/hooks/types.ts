import type { CanvasCard, NoteColor, Point } from '@/utils/canvas/types'

/** Something on its way to the server, which can take a few tries. */
export type Outgoing<T> = { value: T; hasFailed: boolean }

/** Notes this person has added that aren't saved yet, and adding more. */
export type NewNotes = {
  unsaved: CanvasCard[]
  hasFailed: boolean
  addNotes: (contents: string[], spots: Point[], color?: NoteColor) => void
  retry: () => void
}
