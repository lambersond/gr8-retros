import { useMemo } from 'react'
import { toCanvasBoard } from './to-canvas-board'
import { useMoves } from './use-moves'
import { useNewNotes } from './use-new-notes'
import {
  useBoardCards,
  useGroupActions,
  type GroupingOutcome,
} from '@/providers/retro-board/cards'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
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
export function useCanvas() {
  // Kept whole: deleting a card changes its `cards` in place.
  const boardCards = useBoardCards()
  const { unsaved, addNotes, retry } = useNewNotes()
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
        const group = { places, targetCardId, at }
        return saveEach(action.cards, card =>
          groupCards({ ...card, ...group, column: NOTES_COLUMN, position: 0 }),
        )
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
    addNotes,
    hasFailedNotes: board.cards.some(card => card.unsaved === 'failed'),
    retryNotes: retry,
  }
}
