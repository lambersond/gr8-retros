import type { BoardCardsState } from '@/providers/retro-board/cards'
import type { CanvasBoard, CanvasCard, Places } from '@/utils/canvas/types'

/**
 * What the canvas shows of a board, with this person's own changes that aren't
 * saved yet. Leaves out groups with nothing in them, which clearing the board
 * can leave behind for a while.
 */
export function toCanvasBoard(
  boardCards: Pick<BoardCardsState, 'cards' | 'groups'>,
  moved: Places = {},
  unsaved: CanvasCard[] = [],
): CanvasBoard {
  const placeOf = (item: {
    id: string
    canvasX: number | null
    canvasY: number | null
  }) => moved[item.id] ?? { x: item.canvasX ?? 0, y: item.canvasY ?? 0 }

  const groups = Object.values(boardCards.groups)
    .filter(group => group.cardIds.length > 0)
    .map(group => ({ id: group.id, label: group.label, at: placeOf(group) }))
  const groupIds = new Set(groups.map(group => group.id))

  const saved = Object.values(boardCards.cards).map(card => ({
    id: card.id,
    content: card.content,
    createdAt: card.createdAt,
    column: card.column,
    createdBy: card.createdBy,
    // A card can name a group that is gone, or not here yet. It shows as loose
    // rather than nowhere.
    cardGroupId:
      card.cardGroupId && groupIds.has(card.cardGroupId)
        ? card.cardGroupId
        : undefined,
    at: placeOf(card),
  }))
  // Everyone hears of a new note, this person too, which can be before the
  // answer to saving it.
  const added = unsaved.filter(({ id }) => !boardCards.cards[id])

  return { cards: [...saved, ...added], groups }
}
