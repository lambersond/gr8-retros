import { pick, uniq } from 'lodash'
import {
  besideChart,
  quadrantArea,
  sortIntoQuadrants,
} from '@/utils/canvas/quad-chart'
import { findSpots } from '@/utils/canvas/room'
import type { CanvasNode } from './types'
import type { CanvasBoard, CanvasLayout, Rect } from '@/utils/canvas/types'

/**
 * Puts notes in a quadrant without dragging them there, or beside the chart, and
 * with each the group it is in. Says where to go on: with the next one that isn't
 * in a quadrant, in Tab order. Whoever moves one that was sorted already stays
 * with it.
 */
export function sortNotes(
  board: CanvasBoard,
  layout: CanvasLayout,
  nodes: CanvasNode[],
  cardIds: string[],
  visibleArea: Rect,
  /** Undefined is beside the chart. */
  quadrant?: number,
) {
  const { cards, chart } = board
  const itemOf = new Map(
    cards
      .filter(card => !card.unsaved)
      .map(({ id, cardGroupId }) => [id, cardGroupId ?? id]),
  )
  const moving = uniq(cardIds.flatMap(id => itemOf.get(id) ?? []))
  if (!chart || moving.length === 0) return
  const isMoving = (id: string) => moving.includes(itemOf.get(id) ?? id)

  const taken = Object.keys(layout)
    .filter(id => !isMoving(id))
    .map(id => layout[id])
  const spots = findSpots(
    moving.map(id => pick(layout[id], 'width', 'height')),
    taken,
    quadrant === undefined
      ? besideChart(visibleArea, chart)
      : quadrantArea(chart, quadrant),
  )

  const quadrants = sortIntoQuadrants(board)
  const cardNodes = nodes.filter(node => node.type === 'card')
  const waiting = cardNodes.filter(
    ({ id }) => quadrants[id] === undefined && !isMoving(id),
  )
  const last = cardIds.at(-1) ?? ''
  const from = cardNodes.findIndex(({ id }) => id === last)
  const next =
    waiting.find(node => cardNodes.indexOf(node) > from) ?? waiting.at(0)
  const text =
    quadrant === undefined
      ? 'Moved beside the chart.'
      : `Moved to ${chart.names[quadrant]}. ${waiting.length} left.`

  return {
    places: Object.fromEntries(moving.map((id, i) => [id, spots[i]])),
    nextId: quadrants[last] === undefined && next ? next.id : last,
    text,
  }
}
