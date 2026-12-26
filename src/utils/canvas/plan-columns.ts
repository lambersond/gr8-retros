import { sortBy } from 'lodash'
import { CARD_WIDTH } from './constants'
import { cardsInGroup } from './layout'
import { COLUMN_PALETTES } from '@/constants/columns/themes'
import type { CanvasGroup, CanvasOutline, GroupColumn } from './types'

// Like the columns people add themselves.
const NEW_COLUMN = {
  tagline: 'Add a card',
  placeholder: 'Enter card content...',
  emoji: undefined,
}

// From left to right, and from top to bottom for those above each other. Placed
// by hand, those are never quite in line.
function inReadingOrder(groups: CanvasGroup[]) {
  let lane = 0
  let laneStart: number | undefined
  const lanes = new Map<string, number>()
  for (const { id, at } of sortBy(groups, ['at.x', 'id'])) {
    laneStart ??= at.x
    if (at.x - laneStart > CARD_WIDTH / 2) {
      lane += 1
      laneStart = at.x
    }
    lanes.set(id, lane)
  }
  return sortBy(groups, [({ id }) => lanes.get(id), 'at.y', 'id'])
}

// Not from the group's name: two can be called the same.
function findFreeTypes(
  count: number,
  { cards }: CanvasOutline,
  used: string[],
) {
  const taken = new Set([...used, ...cards.map(card => card.column)])
  const types: string[] = []
  for (let n = 1; types.length < count; n++) {
    if (!taken.has(`COLUMN_${n}`)) types.push(`COLUMN_${n}`)
  }
  return types
}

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

  const looseIn = new Set(
    cards.filter(card => !card.cardGroupId).map(card => card.column),
  )
  const kept = sortBy(columns, 'index')
    .filter(({ columnType }) => looseIn.has(columnType))
    .map((column, i) => ({ ...column, index: made.length + i }))

  return { made, kept }
}
