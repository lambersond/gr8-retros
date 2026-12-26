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
  LINE_HEIGHT,
  MAX_CHANGES_PER_SAVE,
  MIN_LINES,
} from './constants'
import type {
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

// Worked out each time and never saved: when a group shrinks or moves away,
// what it pushed down is back.
function settle(boxes: Box[], fixed: Rect[]) {
  const settled: Box[] = []
  for (const box of sortBy(boxes, ['y', 'x', 'id'])) {
    settled.push(slideDown(box, [...fixed, ...settled]))
  }
  return settled
}

export const groupSize = (cards: Pick<CanvasCard, 'content'>[]): Size => ({
  width: CARD_WIDTH + 2 * GROUP_PADDING,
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
  { cards, groups }: PlacedBoard,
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
  for (const { id, ...rect } of settle([...cardBoxes, ...groupBoxes], fixed)) {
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
