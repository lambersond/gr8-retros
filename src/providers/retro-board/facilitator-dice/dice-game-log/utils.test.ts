import { formatElapsed, getSummaryText } from './utils'
import type { RollSummary } from '../types'

describe('providers/retro-board/facilitator-dice/dice-game-log/utils', () => {
  it.each([
    [0, '0s'],
    [8999, '8s'],
    [65_000, '1m 05s'],
    [-500, '0s'],
  ])('formatElapsed(%s) => %s', (ms, expected) => {
    expect(formatElapsed(ms)).toBe(expected)
  })

  it.each<[RollSummary, string | undefined]>([
    [{ kind: 'in-progress' }, undefined],
    [{ kind: 'winner', name: 'Ann' }, 'Ann is the facilitator!'],
    [{ kind: 'picked', name: 'Ann' }, 'Ann was chosen as facilitator.'],
    [
      { kind: 'tie', names: ['Ann', 'Bob'] },
      'Tie between Ann and Bob: roll-off next',
    ],
    [{ kind: 'roll-off', names: ['Ann', 'Bob'] }, 'Roll-off: Ann vs Bob'],
    [
      { kind: 'no-winner', nobodyRolled: false },
      'Roll ended without a winner. Choose a facilitator.',
    ],
    [
      { kind: 'no-winner', nobodyRolled: true },
      'Nobody rolled. Choose a facilitator.',
    ],
  ])('getSummaryText(%o) => %s', (summary, expected) => {
    expect(getSummaryText(summary)).toBe(expected)
  })
})
