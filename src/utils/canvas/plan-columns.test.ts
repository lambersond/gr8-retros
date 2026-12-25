import { NOTES_COLUMN } from './constants'
import { planColumns } from './plan-columns'
import type { CanvasOutline } from './types'

const card = (id: string, day: number, cardGroupId?: string) => ({
  id,
  cardGroupId,
  createdAt: new Date(2026, 0, day),
})
const group = (id: string, label: string, x: number, y = 0) => ({
  id,
  label,
  at: { x, y },
})
const outline = (canvas: CanvasOutline) =>
  planColumns(canvas).map(({ label, cardIds }) => [label, ...cardIds])

describe('planColumns', () => {
  it('has a column for each group, from left to right, then the rest', () => {
    const columns = planColumns({
      cards: [
        card('late', 5, 'right'),
        card('early', 1, 'right'),
        card('l', 2, 'left'),
        card('loose', 3),
      ],
      groups: [group('right', 'Meetings', 600), group('left', 'Focus', -40)],
    })

    expect(columns).toMatchObject([
      { index: 0, id: 'left', label: 'Focus', cardIds: ['l'] },
      { index: 1, id: 'right', label: 'Meetings', cardIds: ['early', 'late'] },
      { index: 2, columnType: NOTES_COLUMN, cardIds: ['loose'] },
    ])
    const types = columns.map(column => column.columnType)
    expect(new Set(types).size).toBe(types.length)
  })

  it('reads groups that are not quite above each other from top to bottom', () => {
    const groups = [
      group('c', 'c', 500, 0),
      group('b', 'b', -8, 400),
      group('a', 'a', 5, 10),
    ]
    const cards = groups.map(({ id }, i) => card(`in-${id}`, i, id))
    expect(outline({ cards, groups })).toEqual([
      ['a', 'in-a'],
      ['b', 'in-b'],
      ['c', 'in-c'],
    ])
  })

  it.each([
    ['there are no groups', [card('a', 1)], [['Everything else', 'a']]],
    ['there is nothing on it', [], []],
  ])('ends with the standard columns when %s', (_, cards, first) => {
    const groups = [group('empty', 'Empty', 0)]
    const columns = outline({ cards, groups })
    expect(columns.slice(0, -4)).toEqual(first)
    expect(columns.at(-4)).toEqual(['Went Well'])
  })
})
