import { CANVAS_LIMIT, GAP, LANE_WIDTH } from './constants'
import { cardSize, layoutCanvas, overlaps } from './layout'
import { placeByColumn } from './place-by-column'
import type { ColumnBoard, Point } from './types'

const TOP = 24
const STEP = cardSize('').height + GAP
const lane = (n: number) => TOP + n * LANE_WIDTH
const createdAt = new Date(2026, 0, 1)

const card = (
  id: string,
  column: string,
  position: number,
  other: { at?: Point; cardGroupId?: string } = {},
) => ({ id, column, position, content: '', createdAt, ...other })

describe('placeByColumn', () => {
  it('puts each column beside the last one, in the order it has there', () => {
    const board = {
      cards: [
        card('second', 'BAD', 2),
        card('first', 'BAD', 1),
        card('good', 'GOOD', 7),
        card('a', 'GOOD', 0, { cardGroupId: 'pair' }),
        card('b', 'BAD', 0, { cardGroupId: 'pair' }),
      ],
      groups: [{ id: 'pair', label: 'Pair', column: 'GOOD', position: 3 }],
    }

    const places = placeByColumn(board, ['GOOD', 'MEH', 'BAD'])

    expect(places).toMatchObject({
      pair: { x: lane(0) - 10, y: TOP },
      good: { x: lane(0) },
      first: { x: lane(1), y: TOP },
      second: { x: lane(1), y: TOP + STEP },
    })
    expect(Object.keys(places)).toHaveLength(4)
    expect(places.good.y).toBeGreaterThan(places.pair.y)
  })

  it('leaves alone what has a place, and keeps clear of it', () => {
    const at = { x: lane(0), y: TOP }
    const board = {
      cards: [card('there', 'BAD', 1, { at }), card('new', 'GOOD', 1)],
      groups: [],
    }
    expect(placeByColumn(board, ['GOOD', 'BAD'])).toEqual({
      new: { x: lane(0), y: TOP + STEP },
    })
  })

  it('has room for a board with a lot on it', () => {
    const cards = Array.from({ length: 300 }, (_, i) =>
      card(`${i}`, i % 3 ? 'GOOD' : 'BAD', i),
    )
    const board: ColumnBoard = { cards, groups: [] }

    const places = placeByColumn(board, ['GOOD', 'BAD'])

    const layout = layoutCanvas({
      cards: cards.map(({ id, ...other }) => ({
        id,
        ...other,
        at: places[id],
      })),
      groups: [],
    })
    // Nothing had to make way: each is where it was put.
    expect(layout).toMatchObject(places)
    const rects = Object.values(layout)
    expect(rects.every(rect => rect.x < CANVAS_LIMIT)).toBe(true)
    expect(
      rects.some((rect, i) =>
        rects.slice(i + 1).some(other => overlaps(rect, other)),
      ),
    ).toBe(false)
  })
})
