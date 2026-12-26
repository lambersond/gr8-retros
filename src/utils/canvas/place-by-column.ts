import { partition, sortBy } from 'lodash'
import { LANE_WIDTH } from './constants'
import {
  cardsInGroup,
  cardSize,
  frameAround,
  groupSize,
  layoutCanvas,
  slideDown,
  toPoint,
} from './layout'
import { ROOM } from './room'
import type { ColumnBoard, Places, Point, Rect } from './types'

// About as much as a laptop shows.
const LANE_HEIGHT = 900

const splitByPlace = <T extends { at?: Point }>(items: T[]) =>
  partition(items, (item): item is T & { at: Point } => !!item.at)

/**
 * Finds a place for whatever has none, as it comes from a board's columns: those
 * of a column together, in the same order, and clear of what is there already. A
 * long column goes on to the right rather than far down.
 */
export function placeByColumn(
  { cards, groups }: ColumnBoard,
  columns: string[],
): Places {
  const [grouped, loose] = partition(cards, card => card.cardGroupId)
  const [placedCards, newCards] = splitByPlace(loose)
  const [placedGroups, newGroups] = splitByPlace(groups)
  const layout = layoutCanvas({
    // Where a card in a group was put doesn't matter.
    cards: [...placedCards, ...grouped.map(card => ({ ...card, at: ROOM }))],
    groups: placedGroups,
  })
  const taken: Rect[] = Object.values(layout)

  const boxes = [
    ...newCards.map(card => ({ ...card, ...ROOM, ...cardSize(card.content) })),
    ...newGroups.map(group => ({
      ...group,
      ...frameAround(ROOM),
      ...groupSize(cardsInGroup(cards, group.id)),
    })),
  ]
  const places: Places = {}
  let lane = 0
  let laneColumn = ''
  for (const { id, column, x, y, width, height } of sortBy(boxes, [
    box => columns.indexOf(box.column),
    'column',
    'position',
    'id',
  ])) {
    const dropIn = () =>
      slideDown({ x: x + lane * LANE_WIDTH, y, width, height }, taken)

    if (laneColumn && column !== laneColumn) lane += 1
    laneColumn = column
    let spot = dropIn()
    while (spot.y > y && spot.y + height > y + LANE_HEIGHT) {
      lane += 1
      spot = dropIn()
    }
    taken.push(spot)
    places[id] = toPoint(spot)
  }
  return places
}
