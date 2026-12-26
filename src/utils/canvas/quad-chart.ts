import { clamp, keyBy, mapValues, pickBy } from 'lodash'
import {
  CANVAS_LIMIT,
  CARD_WIDTH,
  CHART_MARGIN,
  GAP,
  GROUP_WIDTH,
  LANE_WIDTH,
  MIN_CARD_HEIGHT,
  QUADRANT_HEADER,
  QUADRANT_HEIGHT,
  QUADRANT_PADDING,
  QUADRANT_WIDTH,
} from './constants'
import { QUAD_CHARTS } from '@/constants/quad-charts'
import type {
  Area,
  CanvasLayout,
  PlacedBoard,
  Point,
  QuadChart,
  Rect,
} from './types'

/** From left to right, and from top to bottom. */
const QUADRANTS = [0, 1, 2, 3]
const isOnTop = (quadrant: number) => quadrant < 2
const isOnRight = (quadrant: number) => quadrant % 2 === 1

/** What is saved with a board, if it is a chart that there is (still). */
export const toQuadChart = (saved: unknown) =>
  QUAD_CHARTS.some(
    ({ template }) => template === (saved as QuadChart | null)?.template,
  )
    ? (saved as QuadChart)
    : undefined

/**
 * The quadrant something was put in, if any, by the middle of its top: a group
 * grows down as notes are added, which mustn't take it to another one. However
 * far up or down that is, as a quadrant grows with what is put in it.
 */
export function findQuadrant(
  chart: Point | undefined,
  { x, y, width }: Omit<Rect, 'height'>,
) {
  if (!chart) return
  const right = x + width / 2 - chart.x
  const down = y + MIN_CARD_HEIGHT / 2 - chart.y
  if (Math.abs(right) > QUADRANT_WIDTH) return
  return (down < 0 ? 0 : 2) + (right < 0 ? 0 : 1)
}

/** Where notes go in a quadrant: under its name, and off its lines. */
export function quadrantArea({ x, y }: Point, quadrant: number): Area {
  const top = isOnTop(quadrant) ? y - QUADRANT_HEIGHT : y
  return {
    x: (isOnRight(quadrant) ? x : x - QUADRANT_WIDTH) + QUADRANT_PADDING,
    y: top + QUADRANT_HEADER,
    width: QUADRANT_WIDTH - 2 * QUADRANT_PADDING,
    height: QUADRANT_HEIGHT - QUADRANT_HEADER - GAP,
    growsUp: isOnTop(quadrant),
  }
}

/** All that counts as in the chart, to keep what isn't for it out. */
export const chartReach = ({ x }: Point): Rect => ({
  x: x - QUADRANT_WIDTH,
  y: -CANVAS_LIMIT,
  width: 2 * QUADRANT_WIDTH,
  height: 2 * CANVAS_LIMIT,
})

/**
 * The nearest place for a note that isn't over a line going down, on the side
 * that `x` is on.
 */
export function besideLines(
  chart: Point | undefined,
  at: Point,
  x = at.x + CARD_WIDTH / 2,
): Point {
  if (!chart) return at
  const quadrant = findQuadrant(chart, { x, y: at.y, width: 0 })
  if (quadrant !== undefined) {
    const area = quadrantArea(chart, quadrant)
    const right = area.x + area.width - CARD_WIDTH
    return { ...at, x: clamp(at.x, area.x, right) }
  }
  return {
    ...at,
    x:
      x < chart.x
        ? Math.min(at.x, chart.x - QUADRANT_WIDTH - GAP - CARD_WIDTH)
        : Math.max(at.x, chart.x + QUADRANT_WIDTH + GAP),
  }
}

/**
 * The part of an area to the right of the chart, where the notes are that nobody
 * has sorted yet. If there is hardly any, the first part on that side.
 */
export function besideChart(area: Rect, chart?: Point): Rect {
  if (!chart) return area
  const start = chart.x + QUADRANT_WIDTH + CHART_MARGIN
  const x = Math.max(area.x, start)
  const width = area.x + area.width - x
  return width >= CARD_WIDTH
    ? { ...area, x, width }
    : { ...area, x: start, width: 4 * LANE_WIDTH }
}

/** Which quadrant each note and each group is in, for those that are in one. */
export function sortIntoQuadrants({
  cards,
  groups,
  chart,
}: {
  cards: { id: string; at: Point; cardGroupId?: string | null }[]
  groups: { id: string; at: Point }[]
  chart?: Point
}) {
  const inQuadrants = (items: { id: string; at: Point }[], width: number) =>
    mapValues(keyBy(items, 'id'), ({ at }) =>
      findQuadrant(chart, { ...at, width }),
    )
  const byGroup = inQuadrants(groups, GROUP_WIDTH)
  const byCard = {
    ...inQuadrants(cards, CARD_WIDTH),
    ...Object.fromEntries(
      cards.flatMap(({ id, cardGroupId }) =>
        cardGroupId ? [[id, byGroup[cardGroupId]]] : [],
      ),
    ),
  }
  return pickBy(
    { ...byGroup, ...byCard },
    (quadrant): quadrant is number => quadrant !== undefined,
  )
}

/** The quadrants as they are drawn: as tall as it takes for what is in them. */
export function quadrantRects(
  board: PlacedBoard,
  layout: CanvasLayout,
): Rect[] {
  const { chart } = board
  if (!chart) return []
  const { x, y } = chart
  let top = y - QUADRANT_HEIGHT
  let bottom = y + QUADRANT_HEIGHT
  for (const [id, quadrant] of Object.entries(sortIntoQuadrants(board))) {
    const box = layout[id]
    if (isOnTop(quadrant)) top = Math.min(top, box.y - QUADRANT_HEADER)
    else bottom = Math.max(bottom, box.y + box.height + GAP)
  }
  return QUADRANTS.map(quadrant => ({
    x: isOnRight(quadrant) ? x : x - QUADRANT_WIDTH,
    width: QUADRANT_WIDTH,
    ...(isOnTop(quadrant)
      ? { y: top, height: y - top }
      : { y, height: bottom - y }),
  }))
}
