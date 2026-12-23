import { BoardCardsSortOptions } from '@/providers/retro-board/cards'
import type { FacilitatorItem } from './types'
import type { Card } from '@/types'

export function getItemId(item: FacilitatorItem) {
  return `${item.kind}-${item.data.id}`
}

/** The card itself, or a group's cards that are still on the board. */
export function getItemCards(
  item: FacilitatorItem,
  cards: Record<string, Card>,
) {
  if (item.kind === 'card') return [item.data]
  return item.data.cardIds.map(id => cards[id]).filter(Boolean)
}

/**
 * The last of `shownIds` that is still on the board but no longer waiting in
 * the queue, i.e. it was discussed or skipped.
 */
export function findPreviousItem(
  shownIds: string[],
  items: FacilitatorItem[],
  queue: FacilitatorItem[],
) {
  const waitingIds = new Set(queue.map(item => getItemId(item)))
  const doneItems = new Map(
    items
      .map(item => [getItemId(item), item] as const)
      .filter(([id]) => !waitingIds.has(id)),
  )
  const previousId = shownIds.findLast(id => doneItems.has(id))
  return previousId ? doneItems.get(previousId) : undefined
}

/**
 * The cards to un-mark so a discussed item is waiting again: the ones known to
 * have been marked when it was finished, so cards of a group ticked off before
 * that stay ticked. All of them when that isn't known.
 */
export function getCardIdsToReopen(
  item: FacilitatorItem,
  finishedIds: string[],
  cards: Record<string, Card>,
) {
  if (!isItemDiscussed(item, cards)) return []
  const cardIds = getItemCards(item, cards).map(card => card.id)
  const knownIds = cardIds.filter(id => finishedIds.includes(id))
  return knownIds.length > 0 ? knownIds : cardIds
}

/** Moves the item with this id, if it is waiting, to the front. */
export function moveToFront(queue: FacilitatorItem[], itemId?: string) {
  const item = queue.find(queued => getItemId(queued) === itemId)
  return item ? [item, ...queue.filter(queued => queued !== item)] : queue
}

export function isItemDiscussed(
  item: FacilitatorItem,
  cards: Record<string, Card>,
) {
  const itemCards = getItemCards(item, cards)
  return itemCards.length > 0 && itemCards.every(c => c.isDiscussed)
}

function getItemSortValues(item: FacilitatorItem, cards: Record<string, Card>) {
  if (item.kind === 'card') {
    return {
      upvotes: item.data.upvotedBy.length,
      votes: item.data.votes ?? 0,
      actionItemCount: item.data.actionItems?.length ?? 0,
      commentCount: item.data.comments?.length ?? 0,
      newestAt: new Date(item.data.createdAt).getTime(),
      oldestAt: new Date(item.data.createdAt).getTime(),
    }
  }
  const memberCards = getItemCards(item, cards)
  return {
    upvotes: memberCards.reduce((sum, c) => sum + c.upvotedBy.length, 0),
    votes:
      (item.data.votes ?? 0) +
      memberCards.reduce((sum, c) => sum + (c.votes ?? 0), 0),
    actionItemCount: memberCards.reduce(
      (sum, c) => sum + (c.actionItems?.length ?? 0),
      0,
    ),
    commentCount: memberCards.reduce(
      (sum, c) => sum + (c.comments?.length ?? 0),
      0,
    ),
    newestAt:
      memberCards.length > 0
        ? Math.max(...memberCards.map(c => new Date(c.createdAt).getTime()))
        : 0,
    oldestAt:
      memberCards.length > 0
        ? Math.min(...memberCards.map(c => new Date(c.createdAt).getTime()))
        : 0,
  }
}

export function sortItems(
  items: FacilitatorItem[],
  sort: BoardCardsSortOptions,
  cards: Record<string, Card>,
) {
  return items.toSorted((a, b) => {
    const aVals = getItemSortValues(a, cards)
    const bVals = getItemSortValues(b, cards)

    let primary = 0
    switch (sort) {
      case BoardCardsSortOptions.BY_UPVOTES: {
        primary = bVals.upvotes - aVals.upvotes
        break
      }
      case BoardCardsSortOptions.BY_VOTES: {
        primary = bVals.votes - aVals.votes
        break
      }
      case BoardCardsSortOptions.BY_ACTION_ITEM_COUNT: {
        primary = bVals.actionItemCount - aVals.actionItemCount
        break
      }
      case BoardCardsSortOptions.BY_COMMENT_COUNT: {
        primary = bVals.commentCount - aVals.commentCount
        break
      }
      case BoardCardsSortOptions.BY_NEWEST: {
        primary = bVals.newestAt - aVals.newestAt
        break
      }
      case BoardCardsSortOptions.BY_OLDEST: {
        primary = aVals.oldestAt - bVals.oldestAt
        break
      }
    }

    if (primary !== 0) return primary
    return aVals.oldestAt - bVals.oldestAt
  })
}
