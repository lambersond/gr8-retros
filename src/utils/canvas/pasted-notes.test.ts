import {
  canPaste,
  describeProblem,
  toFittingNotes,
  toPastedNotes,
} from './pasted-notes'

const x = (length: number) => 'x'.repeat(length)

describe('toPastedNotes', () => {
  it.each([
    ['a plain list', 'Standups\r\n\r\n  Retros  \n', ['Standups', 'Retros']],
    ['bullets', '- one\n* two\n• three', ['one', 'two', 'three']],
    ['a single note', '3. sprint was busy\n', ['3. sprint was busy']],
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

describe('toFittingNotes', () => {
  it.each([
    ['leaves a note that fits', x(255), [x(255)]],
    ['cuts between words', `a ${x(200)}\n${x(100)}`, [`a ${x(200)}`, x(100)]],
    ['cuts a word only if it has to', `a ${x(300)}`, ['a', x(255), x(45)]],
  ])('%s', (_, text, notes) => {
    expect(toFittingNotes(text)).toEqual(notes)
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

describe('describeProblem', () => {
  it.each([
    ['nothing about what fits', ['x'], undefined],
    ['how long a note is', [x(256)], '256 of 255 characters'],
    ['what a list can have', ['x', x(256)], 'Up to 50 lines of 255 characters'],
  ])('says %s', (_, notes, problem) => {
    expect(describeProblem(notes)).toBe(problem)
  })
})
