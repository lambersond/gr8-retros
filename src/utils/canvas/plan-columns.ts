import { sortBy } from 'lodash'
import { CARD_WIDTH, NOTES_COLUMN } from './constants'
import { byAge, cardsInGroup } from './layout'
import { COLUMN_PALETTES, LEFTOVER_PALETTE } from '@/constants/columns/themes'
import { buildDefaultColumnData } from '@/utils/column-utils'
import type { CanvasGroup, CanvasOutline, PlannedColumn } from './types'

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

/**
 * The columns a canvas turns into: one for each group that has notes, then one
 * for the notes that aren't in any. With no groups to go by, the standard ones
 * come after that. The preview and the server both use this.
 */
export function planColumns({ cards, groups }: CanvasOutline): PlannedColumn[] {
  const members = new Map(
    groups.map(({ id }) => [id, cardsInGroup(cards, id).map(card => card.id)]),
  )
  const grouped = inReadingOrder(
    groups.filter(({ id }) => members.get(id)?.length),
  ).map(({ id, label }, i) => ({
    ...NEW_COLUMN,
    ...COLUMN_PALETTES[i % COLUMN_PALETTES.length],
    id,
    // Not from the name: two groups can be called the same.
    columnType: `COLUMN_${i + 1}`,
    label,
    cardIds: members.get(id) ?? [],
  }))

  const loose = byAge(cards.filter(card => !card.cardGroupId))
  const leftover = {
    ...NEW_COLUMN,
    ...LEFTOVER_PALETTE,
    columnType: NOTES_COLUMN,
    label: 'Everything else',
    cardIds: loose.map(card => card.id),
  }
  const standard = buildDefaultColumnData().map(column => ({
    ...column,
    cardIds: [],
  }))

  return [
    ...grouped,
    ...(loose.length > 0 ? [leftover] : []),
    ...(grouped.length === 0 ? standard : []),
  ].map((column, index) => ({ ...column, index }))
}
