import { minBy, range } from 'lodash'
import { CARD_WIDTH, LANE_WIDTH } from './constants'
import { cardSize, layoutCanvas, slideDown, toPoint } from './layout'
import type { PlacedBoard, Point, Rect } from './types'

/** How many notes fit beside each other. */
export const countLanes = (width: number) =>
  Math.max(1, Math.floor((width - CARD_WIDTH) / LANE_WIDTH) + 1)

/**
 * The first clear spot for a note in an area: down from `start`, then down from
 * the top of each lane to the right of it, and then of those to the left. Below
 * the area, where it started, if that is full.
 */
export function findSpot(
  content: string,
  taken: Rect[],
  area: Rect,
  start: Point = area,
): Point {
  const size = cardSize(content)
  const dropIn = (x: number, y: number) => slideDown({ x, y, ...size }, taken)
  const right = area.x + area.width - size.width
  const lanesLeft = Math.max(0, Math.floor((start.x - area.x) / LANE_WIDTH))
  const first = dropIn(start.x, start.y)

  const spots = [
    first,
    ...[
      ...range(start.x + LANE_WIDTH, right + 1, LANE_WIDTH),
      ...range(start.x - lanesLeft * LANE_WIDTH, start.x, LANE_WIDTH),
    ].map(x => dropIn(x, area.y)),
  ]
  const bottom = area.y + area.height
  return toPoint(spots.find(spot => spot.y + spot.height <= bottom) ?? first)
}

/** Finds a spot for each, one after the other. */
export function findSpots(
  contents: string[],
  taken: Rect[],
  area: Rect,
  start: Point,
): Point[] {
  const spots: Point[] = []
  const all = [...taken]
  for (const content of contents) {
    const spot = findSpot(content, all, area, spots.at(-1) ?? start)
    spots.push(spot)
    all.push({ ...spot, ...cardSize(content) })
  }
  return spots
}

// The top left of an empty canvas, and as many notes across as a laptop shows.
const ROOM = { x: 24, y: 24 }
const ROOM_LANES = 4

/**
 * Finds a spot for notes that come without one, whatever part of the canvas
 * people are looking at: as high up as it goes, and from left to right.
 */
export function findRoom(contents: string[], board: PlacedBoard): Point[] {
  const taken = Object.values(layoutCanvas(board))
  return contents.map(content => {
    const spots = range(ROOM_LANES).map(lane => {
      const x = ROOM.x + lane * LANE_WIDTH
      return slideDown({ x, y: ROOM.y, ...cardSize(content) }, taken)
    })
    const spot = minBy(spots, 'y') ?? spots[0]
    taken.push(spot)
    return toPoint(spot)
  })
}
