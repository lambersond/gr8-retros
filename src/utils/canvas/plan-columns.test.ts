import { planColumns, planQuadrants } from './plan-columns'
import type { CanvasOutline, QuadChart } from './types'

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
  column: 'NOTES',
  at: { x, y },
})
const column = (columnType: string, index: number, label = columnType) => ({
  columnType,
  index,
  label,
})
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

const put = (id: string, x: number, y: number, cardGroupId?: string) => ({
  ...card(id, 1, cardGroupId, 'GOOD'),
  at: { x, y },
})

describe('planQuadrants', () => {
  const chart: QuadChart = {
    template: 'swot',
    isOn: true,
    x: 0,
    y: 0,
    names: ['Strong', 'Weak', 'Open', 'Threat'],
  }
  const { made, kept } = planQuadrants(
    {
      chart,
      cards: [
        put('low', -300, -200),
        put('high', -310, -400),
        put('in-a', 900, 900, 'a'),
        put('waiting', 900, 0),
        { ...put('in-b', 0, 0, 'b'), column: 'BAD' },
      ],
      groups: [
        { ...group('a', 'Builds', -300, -300), column: 'BAD' },
        { ...group('b', 'Later', 1200), column: 'COLUMN_2' },
      ],
    },
    ['NOTES', 'COLUMN_2', 'BAD', 'GOOD'].map((type, i) => column(type, i)),
  )

  it('makes a column of all four, with groups as they are', () => {
    expect(made).toMatchObject([
      {
        label: 'Strong',
        columnType: 'COLUMN_1',
        index: 0,
        itemIds: ['high', 'a', 'low'],
        cardIds: ['low', 'high', 'in-a'],
      },
      // The second one is in use by a group.
      { label: 'Weak', columnType: 'COLUMN_3', index: 1, itemIds: [] },
      { label: 'Open', columnType: 'COLUMN_4', index: 2, itemIds: [] },
      { label: 'Threat', columnType: 'COLUMN_5', index: 3, itemIds: [] },
    ])
  })

  it('keeps the columns of what is beside the chart', () => {
    expect(kept).toEqual([column('COLUMN_2', 4), column('GOOD', 5)])
  })
  it('goes on with the columns that were made of them before', () => {
    const again = planQuadrants(
      {
        chart: { ...chart, names: ['Strong', 'Weak', 'Same', 'Same'] },
        cards: [
          { ...put('sorted', -300, -200), column: 'COLUMN_2' },
          { ...put('added-since', 900, 0), column: 'COLUMN_1' },
          { ...put('in-a', 0, 0, 'a'), column: 'COLUMN_1' },
          { ...put('waiting', 900, 0), column: 'NOTES' },
        ],
        groups: [{ ...group('a', 'Builds', 900), column: 'COLUMN_2' }],
      },
      [
        column('NOTES', 0),
        column('COLUMN_1', 1, 'Strong'),
        column('COLUMN_2', 2, 'Weak'),
        column('COLUMN_3', 3, 'Same'),
      ],
    )

    expect(again.made).toMatchObject([
      { columnType: 'COLUMN_1', cardIds: ['sorted', 'added-since'] },
      { columnType: 'COLUMN_2', itemIds: ['a'], cardIds: ['in-a'] },
      { columnType: 'COLUMN_3', itemIds: [] },
      { columnType: 'COLUMN_7', itemIds: [] },
    ])
    expect(again.kept).toEqual([column('NOTES', 4)])
  })
})
