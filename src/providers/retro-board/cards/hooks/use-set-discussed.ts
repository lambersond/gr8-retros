import { useCallback } from 'react'
import { useChannel } from 'ably/react'
import { BoardCardsMessageType } from '../enums'
import { useBoardCardsDispatch } from '../provider'
import { saveChoice } from '../save-choice'
import { discussedKey } from '../utils'
import { saveJson } from '@/utils/save-json'

/**
 * Marks cards discussed or not. Whoever does it sees it at once; everyone else
 * sees it once it is saved.
 */
export function useSetDiscussed() {
  const dispatch = useBoardCardsDispatch()
  const { publish } = useChannel()

  return useCallback(
    (cardIds: string[], isDiscussed: boolean) => {
      for (const cardId of cardIds) {
        void saveChoice({
          key: discussedKey(cardId),
          choice: isDiscussed,
          issue: 'card_discussed',
          show: value =>
            dispatch({
              type: BoardCardsMessageType.UPDATE_CARD,
              cardId,
              patch: { isDiscussed: value },
            }),
          save: value =>
            saveJson('/api/card/discussed', 'POST', {
              cardId,
              isDiscussed: value,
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
