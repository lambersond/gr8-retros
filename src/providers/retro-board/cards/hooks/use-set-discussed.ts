import { useCallback } from 'react'
import { useChannel } from 'ably/react'
import { BoardCardsMessageType } from '../enums'
import { useBoardCardsDispatch } from '../provider'
import { saveDiscussed } from '../save-discussed'
import { useBoardId } from '@/hooks/use-board-id'

/**
 * Marks cards discussed or not. Whoever does it sees it at once; everyone else
 * sees it once it is saved.
 */
export function useSetDiscussed() {
  const dispatch = useBoardCardsDispatch()
  const { publish } = useChannel(useBoardId())

  return useCallback(
    (cardIds: string[], isDiscussed: boolean) => {
      for (const cardId of cardIds) {
        void saveDiscussed({
          cardId,
          isDiscussed,
          show: value =>
            dispatch({
              type: BoardCardsMessageType.UPDATE_CARD,
              cardId,
              patch: { isDiscussed: value },
            }),
          share: value =>
            publish({
              data: {
                type: BoardCardsMessageType.UPDATE_CARD,
                payload: { cardId, patch: { isDiscussed: value } },
              },
            }),
        })
      }
    },
    [dispatch, publish],
  )
}
