import { useCallback, useMemo } from 'react'
import { useChanges } from './use-changes'
import { useDeletedNotes } from './use-deleted-notes'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import {
  BoardCardsMessageType,
  useBoardCards,
  useBoardCardsDispatch,
  useGroupActions,
  type GroupingOutcome,
} from '@/providers/retro-board/cards'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import { toCanvasBoard } from '@/utils/canvas/to-canvas-board'
import type { NewNotes, NoteEdits } from '../hooks/types'
import type { CanvasAction, MovedCard } from './types'
import type { NoteColor, NoteColors, Places, Point } from '@/utils/canvas/types'

// One after another, stopping at the first that doesn't go through.
async function saveEach(
  cards: MovedCard[],
  save: (card: MovedCard) => Promise<GroupingOutcome>,
) {
  for (const card of cards) {
    if ((await save(card)) !== 'saved') return
  }
}

/** The board as the canvas shows it, and saving what people do on it. */
export function useCanvas(
  unsaved: NewNotes['unsaved'],
  edited: NoteEdits['edited'],
) {
  const boardCards = useBoardCards()
  const { quadChart } = useBoardSettings()
  const chart = quadChart?.isOn ? quadChart : undefined
  const dispatch = useBoardCardsDispatch()
  const places = useChanges<Point>(
    'places',
    useCallback(
      (places: Places) =>
        dispatch({ type: BoardCardsMessageType.MOVE_ITEMS, places }),
      [dispatch],
    ),
  )
  const colors = useChanges<NoteColor>(
    'colors',
    useCallback(
      (colors: NoteColors) => {
        for (const [cardId, color] of Object.entries(colors)) {
          const patch = { color }
          dispatch({ type: BoardCardsMessageType.UPDATE_CARD, cardId, patch })
        }
      },
      [dispatch],
    ),
  )
  const { deletedIds, deleteNotes, ...deletions } = useDeletedNotes()
  const { problem, groupCards, joinGroup, leaveGroup, mergeGroups } =
    useGroupActions()

  const board = useMemo(
    () =>
      toCanvasBoard(boardCards, {
        moved: places.changed,
        colored: colors.changed,
        edited,
        deletedIds,
        unsaved,
        chart,
      }),
    [
      boardCards,
      places.changed,
      colors.changed,
      edited,
      deletedIds,
      unsaved,
      chart,
    ],
  )

  /** Never rejects. What went wrong, if anything, is in `problem`. */
  const save = async (action: CanvasAction) => {
    switch (action.type) {
      case 'move': {
        return places.change(action.places)
      }
      case 'group': {
        const { places, targetCardId, at } = action
        // Where the group is among the columns.
        const target = boardCards.cards[targetCardId]
        const column = target?.column ?? NOTES_COLUMN
        const position = target?.position ?? 0
        const group = { places, targetCardId, at, column, position }
        return saveEach(action.cards, card => groupCards({ ...card, ...group }))
      }
      case 'join': {
        const { places, groupId: cardGroupId } = action
        return saveEach(action.cards, card =>
          joinGroup({ ...card, cardGroupId, places }),
        )
      }
      case 'leave': {
        const { places } = action
        return saveEach(action.cards, ({ cardId, fromGroupId = '' }) =>
          leaveGroup({ cardId, fromGroupId, places }),
        )
      }
      case 'merge': {
        const { groupId: sourceGroupId, targetGroupId } = action
        await mergeGroups({ sourceGroupId, targetGroupId })
      }
    }
  }

  return {
    board,
    problem:
      problem ??
      (places.hasFailed || colors.hasFailed || deletions.hasFailed
        ? ('failed' as const)
        : undefined),
    save,
    color: colors.change,
    deleteNotes,
  }
}
