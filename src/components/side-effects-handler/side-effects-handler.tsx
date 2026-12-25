'use client'

import { useEffect } from 'react'
import { usePreloadPopUps } from './use-preload-pop-ups'
import { useAutoStartGuidedRetro } from '@/components/board-controls'
import { VotingState } from '@/enums'
import {
  BoardCardsInternalActionType,
  BoardCardsMessageType,
  BoardCardsSortOptions,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { useBoardControlsState } from '@/providers/retro-board/controls'

/**
 * This component is responsible for handling any side effects
 *   that may occur on the retro board.
 * It is rendered at the root of the retro board so that it can
 *   listen to changes in the relevant providers and trigger side effects accordingly.
 */
export function SideEffectsHandler() {
  useAutoStartGuidedRetro()
  usePreloadPopUps()
  const cardDispatcher = useBoardCardsDispatch()
  const { votingState, votingResults, guided, discussion } =
    useBoardControlsState(s => ({
      votingState: s.boardControls.voting.state,
      votingResults: s.boardControls.voting.results,
      guided: s.boardControls.guided,
      discussion: s.boardControls.facilitatorMode.isActive
        ? s.boardControls
        : undefined,
    }))

  // Also with each step of a guided retro, and with any change to the controls
  // during a discussion: a filter is only picked for one's own screen, and there
  // everyone has to be on the same card.
  useEffect(() => {
    switch (votingState) {
      case VotingState.IDLE: {
        cardDispatcher({
          type: BoardCardsInternalActionType.RESET_VOTING_RESULTS,
        })
        break
      }
      case VotingState.OPEN: {
        cardDispatcher({
          type: BoardCardsMessageType.SORT_CARDS,
          sort: BoardCardsSortOptions.BY_UPVOTES,
        })
        break
      }
      case VotingState.CLOSED: {
        cardDispatcher({
          type: BoardCardsInternalActionType.CLOSE_VOTING_RESULTS,
          votingResults: votingResults,
        })
        break
      }
      default: {
        break
      }
    }
  }, [votingState, votingResults, guided, discussion])

  return <></>
}
