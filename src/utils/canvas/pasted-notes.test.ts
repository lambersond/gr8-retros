import { canPaste, toPastedNotes } from './pasted-notes'

describe('toPastedNotes', () => {
  it.each([
    ['a plain list', 'Standups\r\n\r\n  Retros  \n', ['Standups', 'Retros']],
    ['bullets', '- one\n* two\n• three', ['one', 'two', 'three']],
    ['numbers', '1. one\n2) two', ['one', 'two']],
    ['a to-do list', '- [ ] one\n- [x] two', ['one', 'two']],
    [
      'what only looks like a marker',
      '-5 degrees\n2026 was good',
      ['-5 degrees', '2026 was good'],
    ],
  ])('makes a note for each line of %s', (_, text, notes) => {
    expect(toPastedNotes(text)).toEqual(notes)
  })
})

describe('canPaste', () => {
  it.each([
    ['fifty short lines', Array.from({ length: 50 }, () => 'x'), true],
    ['too many lines', Array.from({ length: 51 }, () => 'x'), false],
    ['a line too long for a note', ['short', 'x'.repeat(256)], false],
  ])('%s', (_, notes, isAllowed) => {
    expect(canPaste(notes)).toBe(isAllowed)
  })
})
