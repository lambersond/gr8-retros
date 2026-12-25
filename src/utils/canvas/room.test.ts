import { GAP, LANE_WIDTH } from './constants'
import { cardSize, overlaps } from './layout'
import { countLanes, findSpot, findSpots } from './room'
import type { Point } from './types'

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
    expect(findSpot('', fill(taken), area, start)).toEqual(expected)
  })
})

it('finds a spot for each of a list, by how tall it is', () => {
  const contents = ['one', 'two\nlines', 'three', 'four']
  const taken = fill([note(0, 0)])
  const spots = findSpots(contents, taken, area, note(0, 0))
  const rects = spots.map((at, i) => ({ ...at, ...cardSize(contents[i]) }))

  expect(spots[0]).toEqual(note(0, 1))
  expect(spots[1]).toEqual(note(1, 0))
  for (const [i, rect] of rects.entries()) {
    const others = [...taken, ...rects.slice(0, i)]
    expect(others.some(other => overlaps(rect, other))).toBe(false)
  }
})
