import { mapValues, pickBy } from 'lodash'
import { BoardCardsFilterOptions, BoardCardsSortOptions } from './enums'
import type { BoardCardsState } from './types'
import type { Board, Card } from '@/types'
import type { Places } from '@/utils/canvas/types'

export function createInitialState(
  board: Board,
  defaultSort = BoardCardsSortOptions.NONE,
  defaultFilter = BoardCardsFilterOptions.ALL,
) {
  const base: BoardCardsState = {
    cards: {},
    groups: {},
    sort: defaultSort,
    filter: defaultFilter,
  }

  for (const card of board.cards) {
    base.cards[card.id] = card
  }

  for (const group of board.cardGroups) {
    base.groups[group.id] = { ...group, cardIds: [] }
  }

  // Clearing a board can leave its groups behind, with nothing in them.
  const state = withGroupMembers(base)
  return { ...state, groups: pickBy(state.groups, group => group.cardIds[0]) }
}

/**
 * Lists each group's cards: the ones that say they are in it, oldest first. A
 * card is only ever in one group, and in the same place for everyone, whatever
 * order the changes arrived in.
 */
export function withGroupMembers(state: BoardCardsState): BoardCardsState {
  const cards = Object.values(state.cards)
  return {
    ...state,
    groups: mapValues(state.groups, group => ({
      ...group,
      cardIds: cards
        .filter(card => card.cardGroupId === group.id)
        .map(card => card.id),
    })),
  }
}

/** Puts cards or groups somewhere else on the canvas. */
export function withPlaces<T extends Pick<Card, 'canvasX' | 'canvasY'>>(
  items: Record<string, T>,
  places: Places,
) {
  const moved = { ...items }
  for (const [id, { x, y }] of Object.entries(places)) {
    if (moved[id]) moved[id] = { ...moved[id], canvasX: x, canvasY: y }
  }
  return moved
}

/** Leaves every other card as it was, so that only this one is drawn again. */
export function updateCard(
  state: BoardCardsState,
  cardId: string,
  updater: (card: Card) => Card,
) {
  const card = state.cards[cardId]
  if (!card) return state

  return { ...state, cards: { ...state.cards, [cardId]: updater(card) } }
}

/** What a choice that is being saved is about: see `saveChoice`. */
export const discussedKey = (cardId: string) => `discussed ${cardId}`
export const upvotedKey = (cardId: string, userId: string) =>
  `upvoted ${cardId} ${userId}`

/** What was read again after being offline can already have what is added. */
export function addOnce<T extends { id: string }>(items: T[], item: T) {
  return items.some(({ id }) => id === item.id) ? items : [...items, item]
}

export function sortCardsBy(cards: Card[], sort: BoardCardsSortOptions) {
  return cardSortFunctions[sort]?.(cards) ?? cards
}

export function filterCardsBy(cards: Card[], filter: BoardCardsFilterOptions) {
  return cardFilterFunctions[filter]?.(cards) ?? cards
}

// -------------------------------------------------------------------------------
// Private utils
// -------------------------------------------------------------------------------

const getLengthOrZero = (arr: any[] | undefined) => arr?.length ?? 0

const cardFilterFunctions = {
  [BoardCardsFilterOptions.WITH_VOTES]: (cards: Card[]) =>
    cards.filter(card => (card.votes ?? 0) > 0),
  [BoardCardsFilterOptions.WITHOUT_VOTES]: (cards: Card[]) =>
    cards.filter(card => !card.votes),
  [BoardCardsFilterOptions.ALL]: (cards: Card[]) => cards,
} satisfies Record<BoardCardsFilterOptions, (cards: Card[]) => Card[]>

const cardSortFunctions = {
  [BoardCardsSortOptions.BY_UPVOTES]: (cards: Card[]) =>
    cards.toSorted(
      (a, b) => getLengthOrZero(b.upvotedBy) - getLengthOrZero(a.upvotedBy),
    ),
  [BoardCardsSortOptions.BY_DISCUSSED]: (cards: Card[]) =>
    cards.toSorted((a, b) => {
      if (a.isDiscussed === b.isDiscussed) return 0
      return a.isDiscussed ? 1 : -1
    }),
  [BoardCardsSortOptions.BY_ACTION_ITEM_COUNT]: (cards: Card[]) =>
    cards.toSorted(
      (a, b) => getLengthOrZero(b.actionItems) - getLengthOrZero(a.actionItems),
    ),
  [BoardCardsSortOptions.BY_COMMENT_COUNT]: (cards: Card[]) =>
    cards.toSorted(
      (a, b) => getLengthOrZero(b.comments) - getLengthOrZero(a.comments),
    ),
  [BoardCardsSortOptions.BY_NEWEST]: (cards: Card[]) =>
    cards.toSorted(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  [BoardCardsSortOptions.BY_OLDEST]: (cards: Card[]) =>
    cards.toSorted(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    ),
  [BoardCardsSortOptions.NONE]: (cards: Card[]) => cards,
  [BoardCardsSortOptions.BY_VOTES]: (cards: Card[]) =>
    cards.toSorted((a, b) => (b.votes ?? 0) - (a.votes ?? 0)),
} satisfies Record<BoardCardsSortOptions, (cards: Card[]) => Card[]>
