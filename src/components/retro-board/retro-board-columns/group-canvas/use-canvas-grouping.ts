import { useMemo } from 'react'
import { layoutCanvas } from './layout'
import { toCanvasBoard } from './to-canvas-board'
import { useCanvasPositions } from './use-canvas-positions'
import { useBoardId } from '@/hooks/use-board-id'
import {
  useBoardCards,
  useGroupActions,
  type CardGroupState,
  type GroupingOutcome,
} from '@/providers/retro-board/cards'
import { useBoardColumns } from '@/providers/retro-board/columns'
import type { CanvasAction, MovedCard, Point } from './types'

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
export function useCanvasGrouping() {
  // Kept whole: deleting a card changes its `cards` in place.
  const boardCards = useBoardCards()
  const { columns } = useBoardColumns()
  const { positions, moveItems, moveFailed } = useCanvasPositions(useBoardId())
  const { problem, groupCards, joinGroup, leaveGroup, mergeGroups } =
    useGroupActions()

  const board = useMemo(
    () => toCanvasBoard(boardCards, columns, positions ?? {}),
    [boardCards, columns, positions],
  )
  const layout = useMemo(() => layoutCanvas(board), [board])

  // Runs before others hear of the group, so it appears in the right place for
  // them. A group of more was there already, wherever someone else has put it.
  const placeNewGroup = (at: Point) => (group: CardGroupState) => {
    if (group.cardIds.length === 2) void moveItems({ [group.id]: at })
  }

  const saveGroupOf = (cards: MovedCard[], targetCardId: string, at: Point) => {
    const target = boardCards.cards[targetCardId]
    // Not under a column that is gone: voting would list it as orphaned.
    const known = [target, boardCards.cards[cards[0].cardId]].find(card =>
      board.columns.includes(card.column),
    )
    return saveEach(cards, card =>
      groupCards(
        {
          ...card,
          targetCardId,
          column: (known ?? target).column,
          position: target.position ?? 0,
        },
        placeNewGroup(at),
      ),
    )
  }

  /** Never rejects. What went wrong, if anything, is in `problem`. */
  const save = async (action: CanvasAction) => {
    // Not used while a card is in a group, so if taking it out fails this
    // changes nothing.
    if (Object.keys(action.places).length > 0) void moveItems(action.places)

    switch (action.type) {
      case 'group': {
        return saveGroupOf(action.cards, action.targetCardId, action.at)
      }
      case 'join': {
        const cardGroupId = action.groupId
        return saveEach(action.cards, card =>
          joinGroup({ ...card, cardGroupId }),
        )
      }
      case 'leave': {
        return saveEach(action.cards, ({ cardId, fromGroupId = '' }) =>
          leaveGroup({ cardId, fromGroupId }),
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
    layout,
    isLoaded: !!positions,
    problem: problem ?? (moveFailed ? ('failed' as const) : undefined),
    save,
  }
}
