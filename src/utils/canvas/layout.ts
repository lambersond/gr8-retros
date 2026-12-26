import { clamp, sortBy, sumBy } from 'lodash'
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
  GROUP_WIDTH,
  LINE_HEIGHT,
  MAX_CHANGES_PER_SAVE,
  MIN_CARD_HEIGHT,
  MIN_LINES,
} from './constants'
import { findQuadrant, quadrantArea } from './quad-chart'
import type {
  Area,
  Box,
  CanvasCard,
  CanvasLayout,
  CanvasOutline,
  PlacedBoard,
  Places,
  Point,
  Rect,
  Size,
} from './types'

const toCoordinate = (value: number) =>
  // Adding 0 turns the -0 that rounding can give into 0.
  clamp(Math.round(value), -CANVAS_LIMIT, CANVAS_LIMIT) + 0

/** Whole numbers within the canvas. */
export const toPoint = ({ x, y }: Point): Point => ({
  x: toCoordinate(x),
  y: toCoordinate(y),
})

/**
 * Places someone sent. Anyone on the board can send anything, so whatever isn't
 * a place is left out, and so is more than anyone moves at once.
 */
export function toPlaces(value: unknown): Places {
  const places: Places = {}
  const sent = Object.entries(value ?? {}).slice(0, MAX_CHANGES_PER_SAVE)
  for (const [id, at] of sent) {
    const { x, y } = (at ?? {}) as Partial<Point>
    if (Number.isFinite(x) && Number.isFinite(y)) {
      places[id] = toPoint(at as Point)
    }
  }
  return places
}

// Oldest first. Dates of cards that arrived over Ably are text.
const byAge = <T extends Pick<CanvasCard, 'id' | 'createdAt'>>(cards: T[]) =>
  sortBy(cards, [card => new Date(card.createdAt).getTime(), 'id'])

// Compared to an average small letter. Too much only leaves a card some room.
function charWidth(char: string) {
  // Japanese, emoji and the like, and what is as wide as those.
  if (char > '\u2E7F' || '@%MW\u2014\u2026'.includes(char)) return 2.1
  // The older emoji, such as a check mark or a star. Newer ones are two of the
  // above.
  if (char >= '\u2300' && char <= '\u2BFF') return 3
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

export const cardSize = (content: string): Size => ({
  width: CARD_WIDTH,
  height:
    Math.max(MIN_LINES, sumBy(content.split('\n'), linesIn)) * LINE_HEIGHT +
    CARD_FOOTER +
    2 * CARD_PADDING,
})

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height + GAP &&
  b.y < a.y + a.height + GAP

/** Moves a box down until it is clear of what has a place already. */
export function slideDown<T extends Rect>(box: T, taken: Rect[]): T {
  const blocker = taken.find(other => overlaps(box, other))
  return blocker
    ? slideDown({ ...box, y: blocker.y + blocker.height + GAP }, taken)
    : box
}

/** Likewise, up. */
export function slideUp<T extends Rect>(box: T, taken: Rect[]): T {
  const blocker = taken.find(other => overlaps(box, other))
  return blocker
    ? slideUp({ ...box, y: blocker.y - box.height - GAP }, taken)
    : box
}

// The nearest place for it that is under the quadrant's name and off its lines.
// Whatever was put above that stays there if it grows that way.
function moveInto<T extends Rect>(box: T, area: Area): T {
  const x = clamp(box.x, area.x, area.x + area.width - box.width)
  const isAbove = area.growsUp && box.y + MIN_CARD_HEIGHT + GAP <= area.y
  const y = isAbove ? box.y : Math.max(box.y, area.y)
  const lowest = area.y + area.height - box.height
  return { ...box, x, y: area.growsUp ? Math.min(y, lowest) : y }
}

/**
 * Where a box ends up: clear of the others, and in the quadrant it was put in if
 * there is a chart. What doesn't fit there goes on away from the middle, never
 * into the quadrant on the other side.
 */
export function settleBox<T extends Rect>(
  box: T,
  taken: Rect[],
  chart?: Point,
): T {
  const quadrant = findQuadrant(chart, box)
  if (!chart || quadrant === undefined) return slideDown(box, taken)

  const area = quadrantArea(chart, quadrant)
  const inside = moveInto(box, area)
  const slid = slideDown(inside, taken)
  const isIn = slid.y + slid.height <= area.y + area.height
  return isIn || !area.growsUp ? slid : slideUp(inside, taken)
}

// Worked out each time and never saved: when a group shrinks or moves away,
// what it pushed down is back.
function settle(boxes: Box[], fixed: Rect[], chart?: Point) {
  const settled: Box[] = []
  for (const box of sortBy(boxes, ['y', 'x', 'id'])) {
    settled.push(settleBox(box, [...fixed, ...settled], chart))
  }
  return settled
}

export const groupSize = (cards: Pick<CanvasCard, 'content'>[]): Size => ({
  width: GROUP_WIDTH,
  height:
    GROUP_HEADER +
    sumBy(cards, card => cardSize(card.content).height + GROUP_GAP) -
    GROUP_GAP +
    GROUP_PADDING,
})

/** Where a group starts when it is made out of the card at this point. */
export const frameAround = (card: Point) =>
  toPoint({ x: card.x - GROUP_PADDING, y: card.y })

export const cardsInGroup = <
  T extends Omit<CanvasOutline['cards'][number], 'column'>,
>(
  cards: T[],
  groupId: string,
) => byAge(cards.filter(card => card.cardGroupId === groupId))

/**
 * Where everything is. The same on every screen, whatever order it came in, but
 * for the `fixed` areas that it keeps clear on this one.
 */
export function layoutCanvas(
  { cards, groups, chart }: PlacedBoard,
  fixed: Rect[] = [],
): CanvasLayout {
  const members = Object.fromEntries(
    groups.map(({ id }) => [id, cardsInGroup(cards, id)]),
  )
  const cardBoxes = cards
    .filter(card => !card.cardGroupId)
    .map(card => ({ id: card.id, ...card.at, ...cardSize(card.content) }))
  const groupBoxes = groups.map(({ id, at }) => ({
    id,
    ...at,
    ...groupSize(members[id]),
  }))

  const layout: CanvasLayout = {}
  const boxes = settle([...cardBoxes, ...groupBoxes], fixed, chart)
  for (const { id, ...rect } of boxes) {
    layout[id] = rect
    let top = rect.y + GROUP_HEADER
    for (const card of members[id] ?? []) {
      const size = cardSize(card.content)
      layout[card.id] = { x: rect.x + GROUP_PADDING, y: top, ...size }
      top += size.height + GROUP_GAP
    }
  }
  return layout
}
