import type { ColumnPlace } from './types'
import type { BoardCardsState } from '@/providers/retro-board/cards'

// Halving what is between two places for ever would run out of numbers.
const MIN_GAP = 1e-6
// What is added at the end of a column in the meantime goes at least 1 further.
const MAX_GAP = 0.5

/** All of a column from top to bottom, in the order of `useColumnItems`. */
function listColumn(
  { cards, groups }: Pick<BoardCardsState, 'cards' | 'groups'>,
  column: string,
): ColumnPlace[] {
  const cardPlaces = Object.values(cards)
    .filter(card => card.column === column && !card.cardGroupId)
    .map(({ id, position }) => ({
      kind: 'card' as const,
      id,
      position: position ?? 0,
    }))
  const groupPlaces = Object.values(groups)
    .filter(group => group.column === column)
    .map(({ id, position }) => ({ kind: 'group' as const, id, position }))
  return [...cardPlaces, ...groupPlaces].toSorted(
    (a, b) => a.position - b.position,
  )
}

/**
 * Where a card or group goes to be right below another one, or at the top of the
 * column. The rest stays where it is, except for what has to make room: two cards
 * can have the same place, as when they were added at the same moment.
 */
export function placeBelow(
  aboveId: string | undefined,
  item: Pick<ColumnPlace, 'kind' | 'id'>,
  column: string,
  state: Pick<BoardCardsState, 'cards' | 'groups'>,
): ColumnPlace[] {
  const others = listColumn(state, column).filter(({ id }) => id !== item.id)
  const start = others.findIndex(({ id }) => id === aboveId) + 1
  if (start === 0)
    return [{ ...item, position: (others[0]?.position ?? 2) - 1 }]

  const from = others[start - 1].position
  const below = others.slice(start)
  const gapFor = (count: number) =>
    ((below[count - 1]?.position ?? Infinity) - from) / (count + 1)

  let count = 1
  while (gapFor(count) < MIN_GAP) count += 1
  const gap = Math.min(gapFor(count), MAX_GAP)
  return [item, ...below.slice(0, count - 1)].map(({ kind, id }, i) => ({
    kind,
    id,
    position: from + gap * (i + 1),
  }))
}
