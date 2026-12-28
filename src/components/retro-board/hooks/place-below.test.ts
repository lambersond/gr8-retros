import { placeBelow } from './place-below'
import type { BoardCardsState } from '@/providers/retro-board/cards'

// A column with a card for every letter, but a group for G.
const columnOf = (positions: Record<string, number>) => {
  const items = Object.entries(positions).map(([id, position]) => ({
    id,
    position,
    column: 'GOOD',
  }))
  const byId = (group: boolean) =>
    Object.fromEntries(
      items.filter(({ id }) => (id === 'G') === group).map(i => [i.id, i]),
    )
  return { cards: byId(false), groups: byId(true) } as unknown as Pick<
    BoardCardsState,
    'cards' | 'groups'
  >
}

const FRESH = { a: 1, b: 2, c: 3, d: 4, e: 5 }
const AFTER_OTHERS_LEFT = { a: 11, b: 12, c: 14, d: 17, e: 18 }
const SAME_PLACE = { a: 1, b: 2, c: 2, d: 2, e: 3 }
const ALL_THE_SAME = { a: 0, b: 0, c: 0, d: 0, e: 0 }
const WITH_A_GROUP = { a: 1, b: 2, d: 2, e: 3, G: 2 }

describe('components/retro-board/hooks/place-below', () => {
  it.each([
    ['e', undefined, FRESH, 'eabcd', 1],
    ['e', 'a', FRESH, 'aebcd', 1],
    ['a', 'c', FRESH, 'bcade', 1],
    ['a', 'e', FRESH, 'bcdea', 1],
    ['a', 'e', AFTER_OTHERS_LEFT, 'bcdea', 1],
    ['e', 'c', AFTER_OTHERS_LEFT, 'abced', 1],
    ['e', undefined, ALL_THE_SAME, 'eabcd', 1],
    // Only these have to make room.
    ['e', 'b', SAME_PLACE, 'abecd', 3],
    ['a', 'd', ALL_THE_SAME, 'bcdae', 2],
    ['e', 'b', WITH_A_GROUP, 'abedG', 3],
    ['G', 'a', WITH_A_GROUP, 'aGbde', 1],
    // From another column.
    ['x', 'b', FRESH, 'abxcde', 1],
    ['x', undefined, {}, 'x', 1],
  ])('puts %s below %s in %j', (id, aboveId, column, order, changed) => {
    const kind = id === 'G' ? 'group' : 'card'
    const places = placeBelow(aboveId, { kind, id }, 'GOOD', columnOf(column))

    const positions: Record<string, number> = { ...column }
    for (const place of places) positions[place.id] = place.position
    const shown = Object.keys(positions).toSorted(
      (a, b) => positions[a] - positions[b],
    )
    expect(shown.join('')).toBe(order)
    expect(places).toHaveLength(changed)
  })

  it('keeps finding a place between two others', () => {
    const column: Record<string, number> = { a: 1, b: 2 }
    for (let i = 0; i < 100; i++) {
      const id = `new ${i}`
      const places = placeBelow(
        'a',
        { kind: 'card', id },
        'GOOD',
        columnOf(column),
      )
      for (const place of places) column[place.id] = place.position
    }

    const newest = Object.keys(column).toSorted((x, y) => column[x] - column[y])
    expect(newest.slice(0, 3)).toEqual(['a', 'new 99', 'new 98'])
    expect(new Set(Object.values(column)).size).toBe(102)
  })
})
