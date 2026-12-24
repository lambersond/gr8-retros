import type { CanvasBoard, Positions } from './types'
import type { BoardCardsState } from '@/providers/retro-board/cards'
import type { Column } from '@/types'

/**
 * What the canvas shows of a board. Leaves out what has been discussed, as
 * voting does: loose cards, and groups once all of their cards are.
 */
export function toCanvasBoard(
  boardCards: Pick<BoardCardsState, 'cards' | 'groups'>,
  columns: Column[],
  positions: Positions,
): CanvasBoard {
  const cards = Object.values(boardCards.cards)
  const groups = Object.values(boardCards.groups)
  const shownGroupIds = new Set(
    cards.filter(card => !card.isDiscussed).map(card => card.cardGroupId),
  )
  const groupIds = new Set(groups.map(group => group.id))

  return {
    columns: columns.map(column => column.columnType),
    cards: cards
      .filter(({ cardGroupId, isDiscussed }) =>
        cardGroupId && groupIds.has(cardGroupId)
          ? shownGroupIds.has(cardGroupId)
          : !isDiscussed,
      )
      .map(card => ({
        ...card,
        // A card can name a group that is gone, or not here yet. It shows as
        // loose rather than nowhere.
        cardGroupId:
          card.cardGroupId && groupIds.has(card.cardGroupId)
            ? card.cardGroupId
            : undefined,
        at: positions[card.id],
      })),
    groups: groups
      .filter(group => shownGroupIds.has(group.id))
      .map(({ id, label }) => ({ id, label, at: positions[id] })),
  }
}
