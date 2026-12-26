import { groupBy, sortBy } from 'lodash'
import { CARD_WIDTH } from './constants'
import { cardsInGroup } from './layout'
import { sortIntoQuadrants } from './quad-chart'
import { COLUMN_PALETTES } from '@/constants/columns/themes'
import type {
  CanvasOutline,
  GroupColumn,
  Point,
  QuadrantColumn,
  SortedBoard,
} from './types'

// Like the columns people add themselves.
const NEW_COLUMN = {
  tagline: 'Add a card',
  placeholder: 'Enter card content...',
  emoji: undefined,
}

// From left to right, and from top to bottom for those above each other. Placed
// by hand, those are never quite in line.
function inReadingOrder<T extends { id: string; at: Point }>(items: T[]) {
  let lane = 0
  let laneStart: number | undefined
  const lanes = new Map<string, number>()
  for (const { id, at } of sortBy(items, ['at.x', 'id'])) {
    laneStart ??= at.x
    if (at.x - laneStart > CARD_WIDTH / 2) {
      lane += 1
      laneStart = at.x
    }
    lanes.set(id, lane)
  }
  return sortBy(items, [({ id }) => lanes.get(id), 'at.y', 'id'])
}

// Not from the group's name: two can be called the same.
function findFreeTypes(
  count: number,
  { cards, groups }: CanvasOutline,
  used: string[],
) {
  const taken = new Set([
    ...used,
    ...[...cards, ...groups].map(({ column }) => column),
  ])
  const types: string[] = []
  for (let n = 1; types.length < count; n++) {
    if (!taken.has(`COLUMN_${n}`)) types.push(`COLUMN_${n}`)
  }
  return types
}

// After the new ones, in the order they were in.
const keepColumns = <T extends { columnType: string; index: number }>(
  columns: T[],
  inUse: string[],
  start: number,
): T[] =>
  sortBy(columns, 'index')
    .filter(({ columnType }) => inUse.includes(columnType))
    .map((column, i) => ({ ...column, index: start + i }))

/**
 * The columns there are once a canvas's groups have become columns: first one
 * for each group, then the columns that still have a note that isn't in one. The
 * preview and the server both use this.
 */
export function planColumns<T extends { columnType: string; index: number }>(
  canvas: CanvasOutline,
  columns: T[],
): { made: GroupColumn[]; kept: T[] } {
  const { cards, groups } = canvas
  const members = new Map(
    groups.map(({ id }) => [id, cardsInGroup(cards, id).map(card => card.id)]),
  )
  const filled = inReadingOrder(
    groups.filter(({ id }) => members.get(id)?.length),
  )
  const types = findFreeTypes(
    filled.length,
    canvas,
    columns.map(column => column.columnType),
  )
  const made = filled.map(({ id, label }, index) => ({
    ...NEW_COLUMN,
    ...COLUMN_PALETTES[index % COLUMN_PALETTES.length],
    id,
    index,
    columnType: types[index],
    label,
    cardIds: members.get(id) ?? [],
  }))

  const looseIn = cards
    .filter(card => !card.cardGroupId)
    .map(card => card.column)
  return { made, kept: keepColumns(columns, looseIn, made.length) }
}

/**
 * The columns there are once the quadrants of a chart have become columns: all
 * four, then those that still have something that isn't in one. A column that is
 * called like a quadrant was made of it before, so that becomes it again, along
 * with what is in it but isn't in the quadrant: cards that were added since.
 */
export function planQuadrants<
  T extends { columnType: string; index: number; label: string },
>(canvas: SortedBoard, columns: T[]): { made: QuadrantColumn[]; kept: T[] } {
  const { cards, groups, chart } = canvas
  const freeTypes = findFreeTypes(
    chart.names.length,
    canvas,
    columns.map(column => column.columnType),
  )
  const byLabel = groupBy(sortBy(columns, 'index'), 'label')
  const types = chart.names.map(
    (name, index) => byLabel[name]?.shift()?.columnType ?? freeTypes[index],
  )

  const quadrants = sortIntoQuadrants(canvas)
  const groupColumns = new Map(groups.map(({ id, column }) => [id, column]))
  const columnOf = ({ column, cardGroupId }: SortedBoard['cards'][number]) =>
    groupColumns.get(cardGroupId ?? '') ?? column
  const indexOf = (id: string, column: string) =>
    quadrants[id] ?? types.indexOf(column)
  const items = [...cards.filter(card => !card.cardGroupId), ...groups].map(
    ({ id, at, column }) => ({ id, at, column, index: indexOf(id, column) }),
  )

  const made = chart.names.map((label, index) => ({
    ...NEW_COLUMN,
    ...COLUMN_PALETTES[index % COLUMN_PALETTES.length],
    index,
    columnType: types[index],
    label,
    itemIds: inReadingOrder(items.filter(item => item.index === index)).map(
      ({ id }) => id,
    ),
    cardIds: cards
      .filter(card => indexOf(card.id, columnOf(card)) === index)
      .map(({ id }) => id),
  }))
  const inUse = items
    .filter(({ index }) => index === -1)
    .map(({ column }) => column)
  return { made, kept: keepColumns(columns, inUse, made.length) }
}
