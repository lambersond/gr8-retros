import { range } from 'lodash'
import {
  CANVAS_LIMIT,
  GAP,
  LANE_WIDTH,
  QUADRANT_HEIGHT,
  QUADRANT_WIDTH,
} from './constants'
import { cardSize, layoutCanvas, overlaps } from './layout'
import { placeByColumn } from './place-by-column'
import { findQuadrant } from './quad-chart'
import {
  countLanes,
  findRoom,
  findRoomForChart,
  findSpot,
  findSpots,
} from './room'
import type { PlacedBoard, Point } from './types'

const { width, height } = cardSize('')
const STEP = height + GAP
// Room for three notes beside each other and two below.
const area = { x: 100, y: 50, width: 3 * LANE_WIDTH, height: 2 * STEP }
const note = (lane: number, row: number) => ({
  x: area.x + lane * LANE_WIDTH,
  y: area.y + row * STEP,
})
const fill = (spots: Point[]) => spots.map(at => ({ ...at, width, height }))

describe('countLanes', () => {
  it.each([
    [100, 1],
    [width, 1],
    [LANE_WIDTH + width, 2],
    [area.width, 3],
  ])('fits in %s', (room, lanes) => expect(countLanes(room)).toBe(lanes))
})

describe('findSpot', () => {
  it.each([
    ['at the top of an empty area', [], note(0, 0), note(0, 0)],
    ['below what is there', [note(1, 0)], note(1, 0), note(1, 1)],
    [
      'in the next lane when this one is full',
      [note(1, 0), note(1, 1)],
      note(1, 0),
      note(2, 0),
    ],
    [
      'in the first lane after the last',
      [note(1, 0), note(1, 1), note(2, 0), note(2, 1)],
      note(1, 0),
      note(0, 0),
    ],
    [
      'below the area when that is full',
      [0, 1, 2].flatMap(lane => [note(lane, 0), note(lane, 1)]),
      note(1, 0),
      note(1, 2),
    ],
  ])('is %s', (_, taken, start, expected) => {
    expect(findSpot(cardSize(''), fill(taken), area, start)).toEqual(expected)
  })

  it.each([
    ['above a full quadrant at the top', true, note(2, -1)],
    ['below a full one at the bottom', false, note(1, 2)],
  ])('is %s, as near as there is room', (_, growsUp, expected) => {
    // Full, with one more past it in two of the lanes.
    const all = [0, 1, 2].flatMap(lane => [note(lane, 0), note(lane, 1)])
    const more = growsUp ? [note(0, -1), note(1, -1)] : [note(0, 2), note(2, 2)]
    expect(
      findSpot(
        cardSize(''),
        fill([...all, ...more]),
        { ...area, growsUp },
        note(0, 1),
      ),
    ).toEqual(expected)
  })
})

it('finds a spot for each of a list, by how tall it is', () => {
  const contents = ['one', 'two\nlines', 'three', 'four']
  const taken = fill([note(0, 0)])
  const spots = findSpots(
    contents.map(content => cardSize(content)),
    taken,
    area,
    note(0, 0),
  )
  const rects = spots.map((at, i) => ({ ...at, ...cardSize(contents[i]) }))

  expect(spots[0]).toEqual(note(0, 1))
  expect(spots[1]).toEqual(note(1, 0))
  for (const [i, rect] of rects.entries()) {
    const others = [...taken, ...rects.slice(0, i)]
    expect(others.some(other => overlaps(rect, other))).toBe(false)
  }
})

// Where the first note without a place goes.
const top = 24
const lane = (n: number) => 24 + n * LANE_WIDTH
const createdAt = new Date(2026, 0, 1)
const card = (id: string, at: Point, cardGroupId?: string) => ({
  id,
  content: '',
  createdAt,
  cardGroupId,
  at,
})
const onBoard = (
  cards: PlacedBoard['cards'],
  groups: PlacedBoard['groups'] = [],
) => ({ cards, groups })

describe('findRoom', () => {
  it('fills rows of four from the top left', () => {
    const spots = findRoom(['', '', '', '', ''], onBoard([]))

    expect(spots).toEqual([
      ...[0, 1, 2, 3].map(n => ({ x: lane(n), y: top })),
      { x: lane(0), y: top + STEP },
    ])
  })

  it('goes on to the right of a lane that is full', () => {
    const lanes = [0, 1, 2, 3].flatMap(n =>
      range(top, CANVAS_LIMIT, STEP).map(y => ({ x: lane(n), y })),
    )
    const full = onBoard(lanes.map((at, i) => card(`${i}`, at)))

    expect(findRoom([''], full)).toEqual([{ x: lane(4), y: top }])
  })

  it('leaves notes and groups alone, and uses the gaps between them', () => {
    const board = onBoard(
      [
        card('a', { x: lane(0), y: top }),
        card('b', { x: 0, y: 0 }, 'pair'),
        card('c', { x: 0, y: 0 }, 'pair'),
        card('d', { x: lane(3), y: top }),
      ],
      [{ id: 'pair', label: 'Pair', at: { x: lane(2) - 10, y: top - 10 } }],
    )
    const taken = Object.values(layoutCanvas(board))
    const spots = findRoom(['', '', 'two\nlines'], board)

    expect(spots.slice(0, 2)).toEqual([
      { x: lane(1), y: top },
      { x: lane(0), y: top + STEP },
    ])
    for (const spot of spots) {
      const rect = { ...spot, ...cardSize('') }
      expect(taken.some(other => overlaps(rect, other))).toBe(false)
    }
  })
})

describe('findRoomForChart', () => {
  it('leaves nothing in it, nor what comes from a phone or the columns', () => {
    const board = onBoard([card('a', { x: 520, y: 300 })])
    const chart = findRoomForChart(board)
    const [phone] = findRoom([''], board)
    const places = placeByColumn(
      {
        cards: [
          { ...board.cards[0], column: 'NOTES' },
          { ...board.cards[0], id: 'new', column: 'GOOD', at: undefined },
        ],
        groups: [],
      },
      ['GOOD', 'NOTES'],
    )

    for (const at of [board.cards[0].at, phone, places.new]) {
      expect(findQuadrant(chart, { ...at, width })).toBeUndefined()
    }
  })

  it('is left of everything, with the tops in line', () => {
    const at = { x: -3000, y: -200 }
    const chart = findRoomForChart(onBoard([card('a', at)]))

    expect(chart.x + QUADRANT_WIDTH).toBeLessThan(at.x)
    expect(chart.y - QUADRANT_HEIGHT).toBe(at.y)
  })
})
