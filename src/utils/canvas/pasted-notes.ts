import { MAX_NOTE_LENGTH, MAX_PASTED_NOTES } from './constants'

// - a, * a, • a, 1. a, 2) a, and the boxes of a to-do list.
const LIST_MARKER = /^(?:[-*•–]|\d{1,3}[.)])\s+(?:\[[ x]\]\s+)?/i

/** A pasted list as one note per line, without its bullets or numbers. */
export function toPastedNotes(text: string) {
  const lines = text.split(/\r?\n/).map(line => line.trim())
  const notes = lines.filter(Boolean)
  // A single one isn't a list: "24. December was busy".
  if (notes.length < 2) return notes
  return notes.map(note => note.replace(LIST_MARKER, '')).filter(Boolean)
}

export const canPaste = (notes: string[]) =>
  notes.length <= MAX_PASTED_NOTES &&
  notes.every(note => note.length <= MAX_NOTE_LENGTH)

/** What is wrong with notes that `canPaste` refuses, for the person adding them. */
export function describeProblem(notes: string[]) {
  if (canPaste(notes)) return
  return notes.length === 1
    ? `${notes[0].length} of ${MAX_NOTE_LENGTH} characters`
    : `Up to ${MAX_PASTED_NOTES} lines of ${MAX_NOTE_LENGTH} characters`
}

const FITTING = new RegExp(
  String.raw`\S[^]{0,${MAX_NOTE_LENGTH - 1}}(?!\S)|\S{${MAX_NOTE_LENGTH}}`,
  'g',
)

/** A text as notes that aren't too long, cut between words where that works. */
export const toFittingNotes = (text: string) =>
  (text.match(FITTING) ?? []).slice(0, MAX_PASTED_NOTES)
