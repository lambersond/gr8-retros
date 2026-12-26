import { maxBy, minBy, range } from 'lodash'
import {
  CANVAS_LIMIT,
  CARD_WIDTH,
  CHART_MARGIN,
  LANE_WIDTH,
  QUADRANT_HEIGHT,
  QUADRANT_WIDTH,
} from './constants'
import { cardSize, layoutCanvas, slideDown, slideUp, toPoint } from './layout'
import type { Area, PlacedBoard, Point, Rect, Size } from './types'

/** How many notes fit beside each other. */
export const countLanes = (width: number) =>
  Math.max(1, Math.floor((width - CARD_WIDTH) / LANE_WIDTH) + 1)

/**
 * The first clear spot in an area: down from `start`, then down from the top of
 * each lane to the right of it, and then of those to the left. If that is full,
 * below it, where it started. For a quadrant, as near to it as there is room.
 */
export function findSpot(
  size: Size,
  taken: Rect[],
  area: Area,
  start: Point = area,
): Point {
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
  const inside = spots.find(spot => spot.y + spot.height <= bottom)
  if (inside || area.growsUp === undefined) return toPoint(inside ?? first)

  const above = spots.map(({ x }) =>
    slideUp({ x, y: bottom - size.height, ...size }, taken),
  )
  const nearest = area.growsUp ? maxBy(above, 'y') : minBy(spots, 'y')
  return toPoint(nearest ?? first)
}

/** Finds a spot for each, one after the other. */
export function findSpots(
  sizes: Size[],
  taken: Rect[],
  area: Area,
  start?: Point,
): Point[] {
  const spots: Point[] = []
  const all = [...taken]
  for (const size of sizes) {
    const spot = findSpot(size, all, area, spots.at(-1) ?? start)
    spots.push(spot)
    all.push({ ...spot, ...size })
  }
  return spots
}

// The top left of an empty canvas, and as many notes across as a laptop shows.
export const ROOM = { x: 24, y: 24 }
const ROOM_LANES = 4
const ALL_LANES = range(ROOM.x, CANVAS_LIMIT - CARD_WIDTH, LANE_WIDTH)

/**
 * Finds a spot for notes that come without one, whatever part of the canvas
 * people are looking at: as high up as it goes, and from left to right. Further
 * to the right only once a lane is full.
 */
export function findRoom(contents: string[], board: PlacedBoard): Point[] {
  const taken = Object.values(layoutCanvas(board))
  return contents.map(content => {
    const size = cardSize(content)
    const spots = ALL_LANES.map(x =>
      slideDown({ x, y: ROOM.y, ...size }, taken),
    ).filter(({ y, height }) => y + height <= CANVAS_LIMIT)
    const spot = minBy(spots.slice(0, ROOM_LANES), 'y') ?? { ...ROOM, ...size }
    taken.push(spot)
    return toPoint(spot)
  })
}

/**
 * Where the middle of a new quad chart goes: left of all there is, and of where
 * notes from phones and columns turn up, so nothing is in it yet.
 */
export function findRoomForChart(board: PlacedBoard): Point {
  const taken = [ROOM, ...Object.values(layoutCanvas(board))]
  const left = Math.min(...taken.map(({ x }) => x))
  const top = Math.min(...taken.map(({ y }) => y))
  return toPoint({
    // All of it on the canvas, even if there is a note at the very edge.
    x: Math.max(
      left - CHART_MARGIN - QUADRANT_WIDTH,
      QUADRANT_WIDTH - CANVAS_LIMIT,
    ),
    y: top + QUADRANT_HEIGHT,
  })
}
