import { planColumns } from './plan-columns'
import type { CanvasOutline } from './types'

const card = (
  id: string,
  day: number,
  cardGroupId?: string,
  column = 'NOTES',
) => ({
  id,
  cardGroupId,
  column,
  createdAt: new Date(2026, 0, day),
})
const group = (id: string, label: string, x: number, y = 0) => ({
  id,
  label,
  at: { x, y },
})
const column = (columnType: string, index: number) => ({ columnType, index })
const outline = (canvas: CanvasOutline) =>
  planColumns(canvas, []).made.map(({ label, cardIds }) => [label, ...cardIds])

describe('planColumns', () => {
  it('makes a column of each group, from left to right', () => {
    const { made } = planColumns(
      {
        cards: [
          card('late', 5, 'right'),
          card('early', 1, 'right'),
          card('l', 2, 'left'),
          card('loose', 3),
        ],
        groups: [
          group('empty', 'Empty', 0),
          group('right', 'Meetings', 600),
          group('left', 'Focus', -40),
        ],
      },
      [],
    )

    expect(made).toMatchObject([
      { index: 0, id: 'left', label: 'Focus', cardIds: ['l'] },
      { index: 1, id: 'right', label: 'Meetings', cardIds: ['early', 'late'] },
    ])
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

  it('keeps the columns that still have a loose note, after those', () => {
    const { made, kept } = planColumns(
      {
        cards: [
          card('1', 1, 'g', 'GOOD'),
          card('2', 1, undefined, 'BAD'),
          card('3', 1, undefined, 'COLUMN_1'),
        ],
        groups: [group('g', 'Meetings', 0)],
      },
      [column('BAD', 3), column('COLUMN_1', 1), column('GOOD', 0)],
    )

    expect(kept).toEqual([column('COLUMN_1', 1), column('BAD', 2)])
    // Its notes would end up in the other one if they had the same type.
    expect(made).toMatchObject([{ index: 0, columnType: 'COLUMN_2' }])
  })
})
