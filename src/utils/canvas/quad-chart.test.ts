import { range } from 'lodash'
import {
  CARD_WIDTH,
  CHART_MARGIN,
  GAP,
  MIN_CARD_HEIGHT,
  QUADRANT_HEADER,
  QUADRANT_HEIGHT,
  QUADRANT_PADDING,
  QUADRANT_WIDTH,
} from './constants'
import { layoutCanvas, overlaps } from './layout'
import {
  besideChart,
  besideLines,
  findQuadrant,
  quadrantRects,
  sortIntoQuadrants,
  toQuadChart,
} from './quad-chart'
import type { PlacedBoard, Point, QuadChart, Rect } from './types'

const chart: QuadChart = {
  template: 'impact',
  isOn: true,
  x: -1000,
  y: 500,
  names: ['Quick wins', 'Big projects', 'Fill-ins', 'Not now'],
}
const card = (id: string, at: Point, cardGroupId?: string) => ({
  id,
  content: '',
  createdAt: new Date(2026, 0, 1),
  cardGroupId,
  at: { x: chart.x + at.x, y: chart.y + at.y },
})
const group = (id: string, at: Point) => ({ ...card(id, at), label: '' })

const LEFT = -CARD_WIDTH / 2
const UP = -MIN_CARD_HEIGHT / 2

describe('findQuadrant', () => {
  it.each([
    ['top left', { x: LEFT - 1, y: UP - 1 }, 0],
    ['top right', { x: LEFT, y: UP - 1 }, 1],
    ['bottom left', { x: LEFT - 1, y: UP }, 2],
    ['bottom right', { x: LEFT, y: UP }, 3],
  ])('goes by the middle of a note: %s', (_, at, expected) => {
    const { at: place } = card('a', at)
    expect(findQuadrant(chart, { ...place, width: CARD_WIDTH })).toBe(expected)
  })

  it.each([
    ['mostly past its left side', { x: LEFT - QUADRANT_WIDTH - 1, y: 0 }],
    ['mostly past its right side', { x: LEFT + QUADRANT_WIDTH + 1, y: 0 }],
  ])('leaves out a note that is %s', (_, at) => {
    const { at: place } = card('a', at)
    expect(findQuadrant(chart, { ...place, width: CARD_WIDTH })).toBeUndefined()
  })
})

describe('besideLines', () => {
  const PAST = QUADRANT_WIDTH + GAP
  const INSIDE = QUADRANT_WIDTH - QUADRANT_PADDING
  it.each([
    ['just inside its right side', 740, INSIDE - CARD_WIDTH],
    ['just past its right side', 765, PAST],
    ['just past its left side', -765, -PAST - CARD_WIDTH],
    ['just left of its middle', -5, -QUADRANT_PADDING - CARD_WIDTH],
    ['where there is room', 300, 290],
  ])('puts a note on the side people click: %s', (_, x, expected) => {
    const pointer = chart.x + x
    const at = { x: pointer - 10, y: chart.y }
    expect(besideLines(chart, at, pointer)).toEqual({
      ...at,
      x: chart.x + expected,
    })
  })
})

describe('a canvas with a chart', () => {
  const onSide = ({ x, y, width, height }: Rect) => {
    const column = x + width / 2 < chart.x ? 0 : 1
    if (y + height < chart.y) return column
    return y > chart.y ? column + 2 : 'on the line'
  }
  // Dropped all over it, some on top of others: 25 or so in each quadrant.
  const cards = range(100).map(i =>
    card(`${i}`, {
      x: LEFT - QUADRANT_WIDTH + ((i * 389) % (2 * QUADRANT_WIDTH)),
      y: UP - QUADRANT_HEIGHT + ((i * 523) % (2 * QUADRANT_HEIGHT)),
    }),
  )
  const members = (id: string, count: number) =>
    range(count).map(i => card(`${id}-${i}`, { x: 0, y: 0 }, id))
  const board: PlacedBoard = {
    chart,
    cards: [
      ...cards,
      ...members('tall', 9),
      // Just enough below the line in the middle to count for the bottom.
      card('on-the-line', { x: 100, y: UP }),
      card('waiting', { x: QUADRANT_WIDTH + 40, y: 0 }),
    ],
    groups: [group('tall', { x: -600, y: -500 })],
  }
  const layout = layoutCanvas(board)
  const loose = [...cards.map(({ id }) => id), 'tall', 'on-the-line', 'waiting']

  it('shows everything in the quadrant it counts for, however full', () => {
    const quadrants = sortIntoQuadrants(board)
    expect(Object.keys(quadrants)).toHaveLength(cards.length + 11)
    for (const [id, quadrant] of Object.entries(quadrants)) {
      expect([id, onSide(layout[id])]).toEqual([id, quadrant])
    }
  })

  it('keeps notes from overlapping, the same for everyone', () => {
    for (const [i, id] of loose.entries()) {
      const others = loose.slice(i + 1).map(other => layout[other])
      expect(others.some(other => overlaps(layout[id], other))).toBe(false)
    }
    const reversed = { ...board, cards: board.cards.toReversed() }
    expect(layoutCanvas(reversed)).toEqual(layout)
    expect(layout.waiting).toMatchObject(board.cards.at(-1)!.at)
  })

  it('is drawn around what is in it, with room for the names', () => {
    const quadrants = sortIntoQuadrants(board)
    const rects = quadrantRects(board, layout)
    for (const [id, quadrant] of Object.entries(quadrants)) {
      const { x, y, width, height } = rects[quadrant]
      const box = layout[id]
      expect(box.x).toBeGreaterThan(x)
      expect(box.x + box.width).toBeLessThan(x + width)
      expect(box.y).toBeGreaterThanOrEqual(y + QUADRANT_HEADER)
      expect(box.y + box.height).toBeLessThan(y + height)
    }
  })

  it('makes room for a group that grows, away from the middle', () => {
    for (const [at, grown] of [
      [{ x: -600, y: -500 }, 0],
      [{ x: 100, y: 100 }, 3],
    ] as const) {
      const tall = {
        chart,
        cards: members('g', 9),
        groups: [group('g', at)],
      }
      const rects = quadrantRects(tall, layoutCanvas(tall))
      expect(rects[grown].height).toBeGreaterThan(QUADRANT_HEIGHT)
      expect(rects[3 - grown].height).toBe(QUADRANT_HEIGHT)
      // The line in the middle stays where it is.
      expect(rects[0].y + rects[0].height).toBe(chart.y)
      expect(rects[3].y).toBe(chart.y)
    }
  })
})

const area = (x: number, width: number) => ({ x, y: 7, width, height: 500 })

describe('besideChart', () => {
  const start = chart.x + QUADRANT_WIDTH + CHART_MARGIN

  it.each([
    ['what is right of it', area(start - 300, 900), { x: start, width: 600 }],
    ['all of it', area(start + 100, 900), { x: start + 100, width: 900 }],
    ['the first part there', area(chart.x, 300), { x: start }],
  ])('is %s', (_, visible, expected) => {
    expect(besideChart(visible, chart)).toMatchObject({ y: 7, ...expected })
  })

  it('is everything without a chart', () => {
    expect(besideChart(area(0, 900))).toEqual(area(0, 900))
  })
})

it('takes nothing for a chart that there is not', () => {
  expect(toQuadChart(chart)).toBe(chart)
  // eslint-disable-next-line unicorn/no-null -- what an empty column holds
  expect(toQuadChart(null)).toBeUndefined()
  expect(toQuadChart({ ...chart, template: 'gone' })).toBeUndefined()
})
