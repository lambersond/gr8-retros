import { useMemo } from 'react'
import { toCanvasBoard } from './to-canvas-board'
import { useMoves } from './use-moves'
import {
  useBoardCards,
  useGroupActions,
  type GroupingOutcome,
} from '@/providers/retro-board/cards'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import type { NewNotes } from '../hooks/types'
import type { CanvasAction, MovedCard } from './types'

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
export function useCanvas(unsaved: NewNotes['unsaved']) {
  const boardCards = useBoardCards()
  const { moved, move, hasFailed: hasMoveFailed } = useMoves()
  const { problem, groupCards, joinGroup, leaveGroup, mergeGroups } =
    useGroupActions()

  const board = useMemo(
    () => toCanvasBoard(boardCards, moved, unsaved),
    [boardCards, moved, unsaved],
  )

  /** Never rejects. What went wrong, if anything, is in `problem`. */
  const save = async (action: CanvasAction) => {
    switch (action.type) {
      case 'move': {
        return move(action.places)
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
    problem: problem ?? (hasMoveFailed ? ('failed' as const) : undefined),
    save,
  }
}
