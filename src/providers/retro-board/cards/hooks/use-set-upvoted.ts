import { useCallback } from 'react'
import { useChannel } from 'ably/react'
import { BoardCardsMessageType } from '../enums'
import { useBoardCardsDispatch } from '../provider'
import { saveChoice } from '../save-choice'
import { upvotedKey } from '../utils'
import { useAuth } from '@/hooks/use-auth'
import { saveJson } from '@/utils/save-json'

/**
 * Gives a card this person's upvote or takes it back. They see it at once;
 * everyone else sees it once it is saved.
 */
export function useSetUpvoted() {
  const dispatch = useBoardCardsDispatch()
  const { publish } = useChannel()
  const { user } = useAuth()
  const userId = user.id

  return useCallback(
    (cardId: string, isUpvoted: boolean) => {
      void saveChoice({
        key: upvotedKey(cardId, userId),
        choice: isUpvoted,
        issue: 'card_upvote',
        show: value =>
          dispatch({
            type: BoardCardsMessageType.TOGGLE_UPVOTE,
            cardId,
            userId,
            isUpvoted: value,
          }),
        save: value =>
          saveJson('/api/card/upvote', 'POST', { cardId, isUpvoted: value }),
        share: value =>
          publish({
            data: {
              type: BoardCardsMessageType.TOGGLE_UPVOTE,
              payload: { cardId, userId, isUpvoted: value },
            },
          }),
      })
    },
    [dispatch, publish, userId],
  )
}
