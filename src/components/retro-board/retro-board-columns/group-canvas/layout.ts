import { clamp, groupBy, sortBy, sumBy } from 'lodash'
import {
  CANVAS_LIMIT,
  CARD_FOOTER,
  CARD_PADDING,
  CARD_WIDTH,
  CHARS_PER_LINE,
  GAP,
  GROUP_GAP,
  GROUP_HEADER,
  GROUP_PADDING,
  LANE_WIDTH,
  LANES,
  LINE_HEIGHT,
  MARGIN,
  START_ZOOM,
} from './constants'
import type {
  Box,
  CanvasBoard,
  CanvasCard,
  CanvasGroup,
  CanvasLayout,
  Point,
  Positions,
  Rect,
  Size,
} from './types'
import type { Viewport } from '@xyflow/react'

/** Whole numbers within the canvas. */
export const toPoint = ({ x, y }: Point): Point => ({
  x: clamp(Math.round(x), 0, CANVAS_LIMIT),
  y: clamp(Math.round(y), 0, CANVAS_LIMIT),
})

/**
 * The shared positions as read from Ably. Anyone on the board's channel can
 * write there, so anything that isn't a position is left out.
 */
export function parsePositions(value: unknown): Positions {
  const positions: Positions = {}
  for (const [id, at] of Object.entries(value ?? {})) {
    const { x, y } = (at ?? {}) as Partial<Point>
    if (Number.isFinite(x) && Number.isFinite(y)) {
      positions[id] = toPoint(at as Point)
    }
  }
  return positions
}

// Oldest first. Dates of cards that arrived over Ably are text.
const byAge = (cards: CanvasCard[]) =>
  sortBy(cards, [card => new Date(card.createdAt).getTime(), 'id'])

// Compared to an average small letter. Too much only leaves a card some room.
function charWidth(char: string) {
  // Japanese, emoji and the like, and what is as wide as those.
  if (char > '\u2E7F' || '@%MW\u2014\u2026'.includes(char)) return 2.1
  if (/\p{Lu}/u.test(char)) return 1.5
  return /\d/.test(char) ? 1.1 : 1
}

function linesIn(paragraph: string) {
  let lines = 1
  let used = 0
  for (const word of paragraph.split(' ')) {
    const chars = sumBy(word, charWidth)
    if (used > 0 && used + chars > CHARS_PER_LINE) {
      lines += 1
      used = 0
    }
    // A word longer than a line, such as a link, breaks across several.
    lines += Math.floor(Math.max(0, chars - 1) / CHARS_PER_LINE)
    used += (chars % CHARS_PER_LINE) + 1
  }
  return lines
}

export function cardHeight(content: string) {
  const lines = content
    .split('\n')
    .reduce((sum, paragraph) => sum + linesIn(paragraph), 0)
  return lines * LINE_HEIGHT + CARD_FOOTER + 2 * CARD_PADDING
}

const lanesPerColumn = (columns: string[]) =>
  Math.max(1, Math.floor(LANES / Math.max(1, columns.length)))

// Where cards are until someone moves them: under each other in a lane per
// column. Grouped and moved cards keep their spot, so taking a card out of the
// stack, or adding one, moves nothing else.
function startingPlaces({ columns, cards }: CanvasBoard) {
  const lanes = lanesPerColumn(columns)
  const places: Positions = {}
  for (const [column, columnCards] of Object.entries(
    groupBy(cards, 'column'),
  )) {
    // A card whose column was removed goes after the last one.
    const known = columns.indexOf(column)
    const index = known === -1 ? columns.length : known
    const bottoms = Array.from({ length: lanes }, () => 0)
    for (const [i, card] of byAge(columnCards).entries()) {
      const lane = i % lanes
      places[card.id] = {
        // Far enough in for a frame around the first lane to start at 0.
        x: GROUP_PADDING + (index * lanes + lane) * LANE_WIDTH,
        y: bottoms[lane],
      }
      bottoms[lane] += cardHeight(card.content) + GAP
    }
  }
  return places
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height + GAP &&
  b.y < a.y + a.height + GAP

function slideDown(box: Box, taken: Box[]): Box {
  const blocker = taken.find(other => overlaps(box, other))
  return blocker
    ? slideDown({ ...box, y: blocker.y + blocker.height + GAP }, taken)
    : box
}

// Worked out each time and never saved: when a group shrinks or moves away,
// what it pushed down is back. Placed things only give way to each other.
function settle(boxes: Box[]) {
  const settled: Box[] = []
  for (const box of sortBy(boxes, [box => !box.isPlaced, 'y', 'x', 'id'])) {
    settled.push(slideDown(box, settled))
  }
  return settled
}

const groupSize = (cards: CanvasCard[]): Size => ({
  width: CARD_WIDTH + 2 * GROUP_PADDING,
  height:
    GROUP_HEADER +
    cards.reduce((sum, card) => sum + cardHeight(card.content) + GROUP_GAP, 0) -
    GROUP_GAP +
    GROUP_PADDING,
})

/** Where a group starts when it is made out of the card at this point. */
export const frameAround = (card: Point) =>
  toPoint({ x: card.x - GROUP_PADDING, y: card.y })

export const cardsInGroup = (cards: CanvasCard[], groupId: string) =>
  byAge(cards.filter(card => card.cardGroupId === groupId))

/**
 * Where a group belongs, before it gives way to others. Made in the columns, it
 * has no place of its own: then it is where its oldest card was.
 */
export function groupPlace(
  board: CanvasBoard,
  { id, at }: CanvasGroup,
  starts = startingPlaces(board),
) {
  if (at) return at
  const [first] = cardsInGroup(board.cards, id)
  return frameAround(first.at ?? starts[first.id])
}

/** Where everything is. The same on every screen, whatever order it came in. */
export function layoutCanvas(board: CanvasBoard): CanvasLayout {
  const starts = startingPlaces(board)
  const members = Object.fromEntries(
    board.groups.map(({ id }) => [id, cardsInGroup(board.cards, id)]),
  )
  const cardBoxes = board.cards
    .filter(card => !card.cardGroupId)
    .map(card => ({
      id: card.id,
      isPlaced: !!card.at,
      ...(card.at ?? starts[card.id]),
      width: CARD_WIDTH,
      height: cardHeight(card.content),
    }))
  const groupBoxes = board.groups.map(group => ({
    id: group.id,
    // Even one with no place of its own goes first.
    isPlaced: true,
    ...groupPlace(board, group, starts),
    ...groupSize(members[group.id]),
  }))

  const layout: CanvasLayout = {}
  for (const { id, x, y, width, height } of settle([
    ...cardBoxes,
    ...groupBoxes,
  ])) {
    layout[id] = { x, y, width, height }
    let top = y + GROUP_HEADER
    for (const card of members[id] ?? []) {
      layout[card.id] = {
        x: x + GROUP_PADDING,
        y: top,
        width: CARD_WIDTH,
        height: cardHeight(card.content),
      }
      top += layout[card.id].height + GROUP_GAP
    }
  }
  return layout
}

/** The view to open with: readable, from the top, and as wide as the lanes. */
export function startViewport(
  { columns }: CanvasBoard,
  layout: CanvasLayout,
  screen: Size,
): Viewport {
  const rects = Object.values(layout)
  // The lanes and an empty one beside them.
  const lanes = columns.length * lanesPerColumn(columns) + 1
  const width =
    MARGIN +
    Math.max(lanes * LANE_WIDTH, ...rects.map(({ x, width }) => x + width))
  const height =
    MARGIN + Math.max(0, ...rects.map(({ y, height }) => y + height))
  const fitWidth = screen.width / width
  const fitAll = Math.min(fitWidth, screen.height / height)
  const zoom = clamp(
    Math.max(fitAll, Math.min(fitWidth, 1)),
    START_ZOOM.min,
    START_ZOOM.max,
  )
  return { x: MARGIN * zoom, y: MARGIN * zoom, zoom }
}
