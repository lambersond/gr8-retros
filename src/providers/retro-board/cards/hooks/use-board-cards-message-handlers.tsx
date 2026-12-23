import { useMemo } from 'react'
import { BoardCardsMessageType } from '../enums'
import { useBoardCardsDispatch } from '../provider'
import { isSavingDiscussed } from '../save-discussed'

export function useBoardCardsMessageHandlers() {
  const dispatch = useBoardCardsDispatch()

  const handlers = useMemo(() => {
    const h: Record<BoardCardsMessageType, (data: any, name?: string) => void> =
      {
        [BoardCardsMessageType.ADD_CARD]: data =>
          dispatch({
            type: BoardCardsMessageType.ADD_CARD,
            card: data.payload,
          }),

        [BoardCardsMessageType.UPDATE_CARD]: data => {
          const { cardId, patch } = data.payload
          // This tab's newer choice stays on screen until it is saved and
          // shared; an older one arriving meanwhile would flip the card back.
          if ('isDiscussed' in patch && isSavingDiscussed(cardId)) return
          dispatch({
            type: BoardCardsMessageType.UPDATE_CARD,
            cardId,
            patch,
          })
        },

        [BoardCardsMessageType.DELETE_CARD]: data => {
          const { cardId } = data.payload
          dispatch({
            type: BoardCardsMessageType.DELETE_CARD,
            cardId,
          })
        },

        [BoardCardsMessageType.UPDATE_CARDS_COLUMN]: data => {
          const { columnCorrections } = data.payload

          dispatch({
            type: BoardCardsMessageType.UPDATE_CARDS_COLUMN,
            columnCorrections,
          })
        },

        [BoardCardsMessageType.TOGGLE_UPVOTE]: data => {
          const { cardId, userId } = data.payload
          dispatch({
            type: BoardCardsMessageType.TOGGLE_UPVOTE,
            cardId,
            userId,
          })
        },

        [BoardCardsMessageType.ADD_ACTION_ITEM]: data => {
          const { cardId, actionItem } = data.payload
          dispatch({
            type: BoardCardsMessageType.ADD_ACTION_ITEM,
            cardId,
            actionItem,
          })
        },

        [BoardCardsMessageType.UPDATE_ACTION_ITEM]: data => {
          const { cardId, actionItemId, patch } = data.payload
          dispatch({
            type: BoardCardsMessageType.UPDATE_ACTION_ITEM,
            cardId,
            actionItemId,
            patch,
          })
        },

        [BoardCardsMessageType.DELETE_ACTION_ITEM]: data => {
          const { cardId, actionItemId } = data.payload
          dispatch({
            type: BoardCardsMessageType.DELETE_ACTION_ITEM,
            cardId,
            actionItemId,
          })
        },
        [BoardCardsMessageType.SORT_CARDS]: data =>
          dispatch({
            type: BoardCardsMessageType.SORT_CARDS,
            sort: data.payload.sort,
          }),

        [BoardCardsMessageType.DELETE_ALL_CARDS]: () =>
          dispatch({ type: BoardCardsMessageType.DELETE_ALL_CARDS }),

        [BoardCardsMessageType.DELETE_COMPLETED_CARDS]: () =>
          dispatch({ type: BoardCardsMessageType.DELETE_COMPLETED_CARDS }),

        [BoardCardsMessageType.ADD_CARD_COMMENT]: data =>
          dispatch({
            type: BoardCardsMessageType.ADD_CARD_COMMENT,
            cardId: data.payload.newComment.cardId,
            comment: data.payload.newComment,
          }),

        [BoardCardsMessageType.UPDATE_CARD_COMMENT]: data =>
          dispatch({
            type: BoardCardsMessageType.UPDATE_CARD_COMMENT,
            cardId: data.payload.updatedComment.cardId,
            patch: data.payload.updatedComment,
          }),

        [BoardCardsMessageType.DELETE_CARD_COMMENT]: data => {
          const { cardId, commentId } = data.payload
          dispatch({
            type: BoardCardsMessageType.DELETE_CARD_COMMENT,
            cardId,
            commentId,
          })
        },

        [BoardCardsMessageType.CREATE_CARD_GROUP]: data => {
          const { group, cardIds } = data.payload
          dispatch({
            type: BoardCardsMessageType.CREATE_CARD_GROUP,
            group,
            cardIds,
          })
        },

        [BoardCardsMessageType.ADD_CARD_TO_GROUP]: data => {
          const { cardId, groupId } = data.payload
          dispatch({
            type: BoardCardsMessageType.ADD_CARD_TO_GROUP,
            cardId,
            groupId,
          })
        },

        [BoardCardsMessageType.REMOVE_CARD_FROM_GROUP]: data => {
          const { cardId, groupId, position, column } = data.payload
          dispatch({
            type: BoardCardsMessageType.REMOVE_CARD_FROM_GROUP,
            cardId,
            groupId,
            position,
            column,
          })
        },

        [BoardCardsMessageType.DELETE_CARD_GROUP]: data => {
          const { groupId, restoredCards } = data.payload
          dispatch({
            type: BoardCardsMessageType.DELETE_CARD_GROUP,
            groupId,
            restoredCards,
          })
        },

        [BoardCardsMessageType.UPDATE_CARD_GROUP]: data => {
          const { groupId, patch } = data.payload
          dispatch({
            type: BoardCardsMessageType.UPDATE_CARD_GROUP,
            groupId,
            patch,
          })
        },

        [BoardCardsMessageType.UPDATE_CARD_POSITION]: data => {
          const { cardId, position, column } = data.payload
          dispatch({
            type: BoardCardsMessageType.UPDATE_CARD_POSITION,
            cardId,
            position,
            column,
          })
        },

        [BoardCardsMessageType.UPDATE_GROUP_POSITION]: data => {
          const { groupId, position, column } = data.payload
          dispatch({
            type: BoardCardsMessageType.UPDATE_GROUP_POSITION,
            groupId,
            position,
            column,
          })
        },

        [BoardCardsMessageType.DELETE_ORPHANED_CARDS]: data => {
          const { cardIds, groupIds } = data.payload
          dispatch({
            type: BoardCardsMessageType.DELETE_ORPHANED_CARDS,
            cardIds,
            groupIds,
          })
        },
      }

    return h
  }, [dispatch])

  return handlers
}
