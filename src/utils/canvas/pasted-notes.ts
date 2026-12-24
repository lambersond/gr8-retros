import { MAX_NOTE_LENGTH, MAX_PASTED_NOTES } from './constants'

// - a, * a, • a, 1. a, 2) a, and the boxes of a to-do list.
const LIST_MARKER = /^(?:[-*•–]|\d{1,3}[.)])\s+(?:\[[ x]\]\s+)?/i

/** A pasted list as one note per line, without its bullets or numbers. */
export const toPastedNotes = (text: string) =>
  text
    .split(/\r?\n/)
    .map(line => line.trim().replace(LIST_MARKER, ''))
    .filter(Boolean)

export const canPaste = (notes: string[]) =>
  notes.length <= MAX_PASTED_NOTES &&
  notes.every(note => note.length <= MAX_NOTE_LENGTH)
