import { useMemo } from 'react'
import { BoardCardsMessageType } from '../enums'
import { useBoardCardsDispatch } from '../provider'
import { isAwaitingSave } from '../save-choice'
import { discussedKey, upvotedKey } from '../utils'
import { useBoardColumns } from '@/providers/retro-board/columns'
import { toPlaces } from '@/utils/canvas/layout'

type MessageHandler = (data: any) => void

export function useBoardCardsMessageHandlers() {
  const dispatch = useBoardCardsDispatch()

  const { columns } = useBoardColumns()

  const handlers = useMemo(() => {
    // A canvas's groups become columns with the same id. A message about one
    // that was still on its way by then is about how the board used to be.
    const unlessColumn =
      (handle: MessageHandler): MessageHandler =>
      data => {
        const groupId = data.payload.groupId ?? data.payload.group?.id
        if (!columns.some(column => column.id === groupId)) handle(data)
      }

    const h: Record<BoardCardsMessageType, (data: any, name?: string) => void> =
      {
        [BoardCardsMessageType.ADD_CARD]: data =>
          dispatch({
            type: BoardCardsMessageType.ADD_CARD,
            card: data.payload,
          }),

        [BoardCardsMessageType.UPDATE_CARD]: data => {
          const { cardId, patch } = data.payload
          // An older change arriving mid-save would flip the card back.
          if (
            'isDiscussed' in patch &&
            isAwaitingSave(discussedKey(cardId), patch.isDiscussed)
          ) {
            return
          }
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
          const { cardId, userId, isUpvoted } = data.payload
          // As above: only ever holds back this person's own upvote.
          if (isAwaitingSave(upvotedKey(cardId, userId), isUpvoted)) return
          dispatch({
            type: BoardCardsMessageType.TOGGLE_UPVOTE,
            cardId,
            userId,
            isUpvoted,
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

        [BoardCardsMessageType.CREATE_CARD_GROUP]: unlessColumn(data => {
          const { group, cardIds } = data.payload
          dispatch({
            type: BoardCardsMessageType.CREATE_CARD_GROUP,
            group,
            cardIds,
          })
        }),

        [BoardCardsMessageType.ADD_CARD_TO_GROUP]: unlessColumn(data => {
          const { cardId, groupId } = data.payload
          dispatch({
            type: BoardCardsMessageType.ADD_CARD_TO_GROUP,
            cardId,
            groupId,
          })
        }),

        [BoardCardsMessageType.REMOVE_CARD_FROM_GROUP]: unlessColumn(data => {
          const { cardId, groupId, position, column } = data.payload
          dispatch({
            type: BoardCardsMessageType.REMOVE_CARD_FROM_GROUP,
            cardId,
            groupId,
            position,
            column,
          })
        }),

        [BoardCardsMessageType.DELETE_CARD_GROUP]: unlessColumn(data => {
          const { groupId, restoredCards } = data.payload
          dispatch({
            type: BoardCardsMessageType.DELETE_CARD_GROUP,
            groupId,
            restoredCards,
          })
        }),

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

        [BoardCardsMessageType.MOVE_ITEMS]: data =>
          dispatch({
            type: BoardCardsMessageType.MOVE_ITEMS,
            places: toPlaces(data.payload.places),
          }),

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
  }, [dispatch, columns])

  return handlers
}
