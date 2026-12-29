import { omit } from 'lodash'
import type {
  CanvasBoard,
  CanvasCard,
  NoteColors,
  NoteEdit,
  Places,
  QuadChart,
} from './types'
import type { Card, CardGroup } from '@/types'

/**
 * What the canvas shows of a board, with this person's own changes that aren't
 * saved yet. Leaves out groups with nothing in them, which clearing the board
 * can leave behind for a while.
 */
export function toCanvasBoard(
  boardCards: {
    cards: Record<string, Card>
    groups: Record<string, CardGroup & { cardIds: string[] }>
  },
  {
    moved = {},
    colored = {},
    edited = {},
    deletedIds = [],
    unsaved = [],
    chart,
  }: {
    moved?: Places
    colored?: NoteColors
    edited?: Record<string, NoteEdit>
    deletedIds?: string[]
    unsaved?: CanvasCard[]
    chart?: QuadChart
  } = {},
): CanvasBoard {
  const placeOf = (item: {
    id: string
    canvasX: number | null
    canvasY: number | null
  }) => moved[item.id] ?? { x: item.canvasX ?? 0, y: item.canvasY ?? 0 }

  const cards: Record<string, Card> = omit(boardCards.cards, deletedIds)
  const groups = Object.values(boardCards.groups)
    .filter(group => group.cardIds.some(id => cards[id]))
    .map(group => ({
      id: group.id,
      label: group.label,
      column: group.column,
      at: placeOf(group),
    }))
  const groupIds = new Set(groups.map(group => group.id))

  const saved = Object.values(cards).map(card => ({
    id: card.id,
    content: edited[card.id]?.content ?? card.content,
    hasFailedEdit: edited[card.id]?.hasFailed,
    createdAt: card.createdAt,
    column: card.column,
    createdBy: card.createdBy,
    color: colored[card.id] ?? card.color ?? undefined,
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

  return { cards: [...saved, ...added], groups, chart }
}
