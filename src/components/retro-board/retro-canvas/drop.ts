import { pick } from 'lodash'
import { GAP } from '@/utils/canvas/constants'
import {
  cardsInGroup,
  frameAround,
  overlaps,
  toPoint,
} from '@/utils/canvas/layout'
import { besideLines, findQuadrant } from '@/utils/canvas/quad-chart'
import type { CanvasAction, HeldItem, MovedCard } from './types'
import type {
  CanvasBoard,
  CanvasLayout,
  Places,
  Point,
  Rect,
} from '@/utils/canvas/types'

const contains = (rect: Rect | undefined, { x, y }: Point) =>
  !!rect &&
  x >= rect.x &&
  x <= rect.x + rect.width &&
  y >= rect.y &&
  y <= rect.y + rect.height

const isGroup = ({ groups }: CanvasBoard, id: string) =>
  groups.some(group => group.id === id)

/**
 * The group or loose card the pointer is on, if dropping there would do
 * something. A card in a group counts as its group. A group only goes into
 * another group: being moved past loose cards must not pick them up. A note that
 * is still being saved can't be in a group yet.
 */
export function findDropTarget(
  board: CanvasBoard,
  layout: CanvasLayout,
  { id: heldId, fromGroupId }: HeldItem,
  pointer: Point,
): string | undefined {
  const isUnder = ({ id }: { id: string }) =>
    id !== heldId && contains(layout[id], pointer)

  const group = board.groups.find(other => isUnder(other))
  if (group) return group.id === fromGroupId ? undefined : group.id
  if (isGroup(board, heldId)) return
  return board.cards.find(
    card => !card.cardGroupId && !card.unsaved && isUnder(card),
  )?.id
}

// It takes two to make a group. The card this leaves on its own stays put.
export function placeLastOnes(
  board: CanvasBoard,
  layout: CanvasLayout,
  moved: MovedCard[],
): Places {
  const ids = new Set(moved.map(card => card.cardId))
  const places: Places = {}
  for (const groupId of new Set(moved.map(card => card.fromGroupId))) {
    if (!groupId) continue
    const staying = cardsInGroup(board.cards, groupId).filter(
      card => !ids.has(card.id),
    )
    if (staying.length === 1) {
      const [{ id }] = staying
      places[id] = pick(layout[id], 'x', 'y')
    }
  }
  return places
}

// The first of these that is in the same quadrant, with nothing of it over a line:
// it would be moved off that, and so back over what it is beside.
const stayInQuadrant = (
  { chart }: CanvasBoard,
  { width, ...from }: Rect,
  places: Point[],
) =>
  toPoint(
    places.find(
      place =>
        findQuadrant(chart, { ...place, width }) ===
          findQuadrant(chart, { ...from, width }) &&
        besideLines(chart, place).x === place.x,
    ) ?? from,
  )

// Let go of beside a group but partly over it: goes next to it. The layout would
// put it below, which for a tall group is off the screen.
function getDropPlace(
  board: CanvasBoard,
  layout: CanvasLayout,
  heldId: string,
  droppedAt: Point,
  pointer: Point,
) {
  const box = { ...layout[heldId], ...droppedAt }
  const under = board.groups.find(
    ({ id }) => id !== heldId && overlaps(box, layout[id]),
  )
  if (!under) return toPoint(droppedAt)

  const { x, y, width, height } = layout[under.id]
  if (pointer.y > y + height) return toPoint(droppedAt)
  const right = { x: x + width + GAP, y: droppedAt.y }
  const left = { x: x - box.width - GAP, y: droppedAt.y }
  if (pointer.x > x + width) return stayInQuadrant(board, box, [right, left])
  if (pointer.x < x) return stayInQuadrant(board, box, [left, right])
  return toPoint(droppedAt)
}

/** What dropping something does. Undefined: it goes back where it was. */
export function getDropAction(
  board: CanvasBoard,
  layout: CanvasLayout,
  held: HeldItem,
  droppedAt: Point,
  pointer: Point,
): CanvasAction | undefined {
  const { id, fromGroupId } = held
  const targetId = findDropTarget(board, layout, held, pointer)
  const dropped = {
    [id]: getDropPlace(board, layout, id, droppedAt, pointer),
  }

  if (isGroup(board, id)) {
    return targetId
      ? { type: 'merge', groupId: id, targetGroupId: targetId }
      : { type: 'move', places: dropped }
  }

  if (fromGroupId && contains(layout[fromGroupId], pointer)) return
  const cards = [{ cardId: id, fromGroupId }]
  const places = placeLastOnes(board, layout, cards)

  if (!targetId) {
    return fromGroupId
      ? { type: 'leave', cards, places: { ...places, ...dropped } }
      : { type: 'move', places: dropped }
  }
  if (isGroup(board, targetId)) {
    return { type: 'join', cards, groupId: targetId, places }
  }
  const at = frameAround(layout[targetId])
  return { type: 'group', cards, targetCardId: targetId, at, places }
}

// Cards are taken out one by one, and a group ends when one is left in it. So if
// all of its cards are picked, the last is on its own when its turn comes.
function isFreed(
  { cards }: CanvasBoard,
  picked: MovedCard[],
  { cardId, fromGroupId }: MovedCard,
) {
  if (!fromGroupId) return false
  const together = picked.filter(card => card.fromGroupId === fromGroupId)
  return (
    together.length > 1 &&
    together.length === cardsInGroup(cards, fromGroupId).length &&
    together.at(-1)?.cardId === cardId
  )
}

/** The same without dragging, for picked cards in the order they were picked. */
export function getPickAction(
  board: CanvasBoard,
  layout: CanvasLayout,
  pickedIds: string[],
): CanvasAction | undefined {
  const picked = pickedIds.flatMap(id => {
    const card = board.cards.find(other => other.id === id)
    return card ? [{ cardId: id, fromGroupId: card.cardGroupId }] : []
  })
  const groupId = picked.find(card => card.fromGroupId)?.fromGroupId

  if (!groupId) {
    // Where the last one is, so it is on screen.
    const target = picked.at(-1)
    if (!target || picked.length < 2) return
    const at = frameAround(layout[target.cardId])
    const cards = picked.slice(0, -1)
    return { type: 'group', cards, targetCardId: target.cardId, at, places: {} }
  }

  const joining = picked.filter(card => card.fromGroupId !== groupId)
  if (joining.length > 0) {
    const places = placeLastOnes(board, layout, joining)
    const cards = joining.map(card =>
      isFreed(board, picked, card) ? { cardId: card.cardId } : card,
    )
    return { type: 'join', cards, groupId, places }
  }

  const frame = layout[groupId]
  const beside = picked.map(({ cardId }) => {
    const { y, width } = layout[cardId]
    const places = [
      { x: frame.x + frame.width + GAP, y },
      { x: frame.x - width - GAP, y },
    ]
    return [cardId, stayInQuadrant(board, layout[cardId], places)]
  })
  const places = {
    ...placeLastOnes(board, layout, picked),
    ...Object.fromEntries(beside),
  }
  const cards = picked.filter(card => !isFreed(board, picked, card))
  return { type: 'leave', cards, places }
}
