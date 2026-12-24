/* eslint-disable unicorn/no-null */
import {
  BoardCardsMessageType,
  BoardCardsInternalActionType,
  BoardCardsFilterOptions,
  BoardCardsSortOptions,
} from './enums'
import * as utils from './utils'
import type { ActionHandler, BoardCardsReducerAction } from './types'

export const boardCardActionHandlers: {
  [K in BoardCardsMessageType | BoardCardsInternalActionType]: ActionHandler<
    Extract<BoardCardsReducerAction, { type: K }>
  >
} = {
  [BoardCardsMessageType.ADD_CARD]: (state, action) => {
    return {
      ...state,
      cards: { ...state.cards, [action.card.id]: action.card },
    }
  },
  [BoardCardsMessageType.UPDATE_CARD]: (state, action) => {
    const { cardId, patch } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      ...patch,
    }))
  },
  [BoardCardsMessageType.DELETE_CARD]: (state, action) => {
    delete state.cards[action.cardId]
    return { ...state }
  },
  [BoardCardsMessageType.DELETE_ALL_CARDS]: state => {
    return {
      cards: {},
      groups: {},
      filter: state.filter,
      sort: state.sort,
    }
  },
  [BoardCardsMessageType.DELETE_COMPLETED_CARDS]: state => {
    // Keep cards that aren't completed (not discussed, or with open action items).
    const newCards: typeof state.cards = {}
    for (const card of Object.values(state.cards)) {
      if (!card.isDiscussed || card.actionItems.some(item => !item.isDone)) {
        newCards[card.id] = card
      }
    }

    // Reconcile groups against the surviving cards: keep groups with 2+ cards,
    // disband a group down to 1 card (the survivor becomes standalone), and drop
    // groups that lost all their cards.
    const newGroups: typeof state.groups = {}
    for (const group of Object.values(state.groups)) {
      const remaining = group.cardIds.filter(id => newCards[id])
      if (remaining.length >= 2) {
        newGroups[group.id] = { ...group, cardIds: remaining }
      } else if (remaining.length === 1) {
        const survivorId = remaining[0]
        newCards[survivorId] = {
          ...newCards[survivorId],
          cardGroupId: null,
          position: group.position ?? 0,
        }
      }
    }

    return { ...state, cards: newCards, groups: newGroups }
  },
  [BoardCardsMessageType.UPDATE_CARDS_COLUMN]: (state, action) => {
    const { columnCorrections } = action

    const newCards = { ...state.cards }
    for (const card of Object.values(newCards)) {
      for (const { from, to } of columnCorrections) {
        if (card.column === from) {
          newCards[card.id] = { ...card, column: to }
        }
      }
    }
    return { ...state, cards: newCards }
  },
  [BoardCardsMessageType.TOGGLE_UPVOTE]: (state, action) => {
    const { cardId, userId } = action

    return utils.updateCard(state, cardId, card => {
      const hasUpvoted = card.upvotedBy.includes(userId)
      const upvotedBy = hasUpvoted
        ? card.upvotedBy.filter(id => id !== userId)
        : [...card.upvotedBy, userId]

      return { ...card, upvotedBy }
    })
  },
  [BoardCardsMessageType.ADD_ACTION_ITEM]: (state, action) => {
    const { cardId, actionItem } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      actionItems: [...card.actionItems, actionItem],
    }))
  },
  [BoardCardsMessageType.UPDATE_ACTION_ITEM]: (state, action) => {
    const { cardId, actionItemId, patch } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      actionItems: card.actionItems.map(ai =>
        ai.id === actionItemId ? { ...ai, ...patch } : ai,
      ),
    }))
  },
  [BoardCardsMessageType.DELETE_ACTION_ITEM]: (state, action) => {
    const { cardId, actionItemId } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      actionItems: card.actionItems.filter(ai => ai.id !== actionItemId),
    }))
  },
  [BoardCardsMessageType.ADD_CARD_COMMENT]: (state, action) => {
    const { comment, cardId } = action

    return utils.updateCard(state, cardId, card => {
      const comments = card?.comments || []
      return {
        ...card,
        comments: [...comments, comment],
      }
    })
  },
  [BoardCardsMessageType.UPDATE_CARD_COMMENT]: (state, action) => {
    const { patch, cardId } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      comments: card.comments.map(comment =>
        comment.id === patch.id ? { ...comment, ...patch } : comment,
      ),
    }))
  },
  [BoardCardsMessageType.DELETE_CARD_COMMENT]: (state, action) => {
    const { cardId, commentId } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      comments: card.comments.filter(comment => comment.id !== commentId),
    }))
  },
  [BoardCardsMessageType.SORT_CARDS]: (state, action) => {
    return { ...state, sort: action.sort }
  },
  [BoardCardsInternalActionType.FILTER_CARDS]: (state, action) => {
    return { ...state, filter: action.filter }
  },
  [BoardCardsInternalActionType.CLOSE_VOTING_RESULTS]: (state, action) => {
    const newStateCards = { ...state.cards }
    const newStateGroups = { ...state.groups }
    for (const [id, votes] of Object.entries(action.votingResults)) {
      const card = newStateCards[id]
      if (card) {
        newStateCards[id] = { ...card, votes: votes.length }
      }
      const group = newStateGroups[id]
      if (group) {
        newStateGroups[id] = { ...group, votes: votes.length }
      }
    }
    // With no votes there is nothing to narrow the cards down to, so they all
    // stay, in the order they had while voting was open.
    const hasVotes = Object.keys(action.votingResults).length > 0
    return {
      ...state,
      cards: newStateCards,
      groups: newStateGroups,
      filter: hasVotes
        ? BoardCardsFilterOptions.WITH_VOTES
        : BoardCardsFilterOptions.ALL,
      sort: hasVotes
        ? BoardCardsSortOptions.BY_VOTES
        : BoardCardsSortOptions.BY_UPVOTES,
    }
  },
  [BoardCardsInternalActionType.RESET_VOTING_RESULTS]: state => {
    const newStateCards = { ...state.cards }
    for (const card of Object.values(newStateCards)) {
      newStateCards[card.id] = { ...card, votes: 0 }
    }
    const newStateGroups = { ...state.groups }
    for (const group of Object.values(newStateGroups)) {
      newStateGroups[group.id] = { ...group, votes: 0 }
    }
    return {
      ...state,
      cards: newStateCards,
      groups: newStateGroups,
      filter: BoardCardsFilterOptions.ALL,
      sort: BoardCardsSortOptions.NONE,
    }
  },
  [BoardCardsMessageType.CREATE_CARD_GROUP]: (state, action) => {
    const { group, cardIds } = action
    const newCards = { ...state.cards }
    for (const cardId of cardIds) {
      if (newCards[cardId]) {
        newCards[cardId] = {
          ...newCards[cardId],
          cardGroupId: group.id,
          position: undefined,
        }
      }
    }
    return {
      ...state,
      cards: newCards,
      groups: { ...state.groups, [group.id]: group },
    }
  },
  [BoardCardsMessageType.ADD_CARD_TO_GROUP]: (state, action) => {
    const { cardId, groupId } = action
    const group = state.groups[groupId]
    if (!group || !state.cards[cardId]) return state
    if (group.cardIds.includes(cardId)) return state

    const newCards = {
      ...state.cards,
      [cardId]: {
        ...state.cards[cardId],
        cardGroupId: groupId,
        position: undefined,
      },
    }
    const newGroups = {
      ...state.groups,
      [groupId]: { ...group, cardIds: [...group.cardIds, cardId] },
    }
    return { ...state, cards: newCards, groups: newGroups }
  },
  [BoardCardsMessageType.REMOVE_CARD_FROM_GROUP]: (state, action) => {
    const { cardId, groupId, position, column } = action
    const group = state.groups[groupId]
    if (!group || !state.cards[cardId]) return state

    const newCardIds = group.cardIds.filter(id => id !== cardId)
    const newCards = {
      ...state.cards,
      [cardId]: {
        ...state.cards[cardId],
        cardGroupId: null,
        position,
        ...(column && { column }),
      },
    }

    // Dissolve group if only 1 card remains
    if (newCardIds.length <= 1) {
      const newGroups = { ...state.groups }
      delete newGroups[groupId]
      // Restore remaining card to standalone
      const remainingId = newCardIds[0]
      if (remainingId && newCards[remainingId]) {
        newCards[remainingId] = {
          ...newCards[remainingId],
          cardGroupId: null,
          position: group.position ?? 0,
        }
      }
      return { ...state, cards: newCards, groups: newGroups }
    }

    return {
      ...state,
      cards: newCards,
      groups: {
        ...state.groups,
        [groupId]: { ...group, cardIds: newCardIds },
      },
    }
  },
  [BoardCardsMessageType.DELETE_CARD_GROUP]: (state, action) => {
    const { groupId, restoredCards } = action
    const newGroups = { ...state.groups }
    delete newGroups[groupId]

    const newCards = { ...state.cards }
    for (const { cardId, position, column } of restoredCards) {
      if (newCards[cardId]) {
        newCards[cardId] = {
          ...newCards[cardId],
          cardGroupId: null,
          position,
          ...(column && { column }),
        }
      }
    }
    return { ...state, cards: newCards, groups: newGroups }
  },
  [BoardCardsMessageType.UPDATE_CARD_GROUP]: (state, action) => {
    const { groupId, patch } = action
    const group = state.groups[groupId]
    if (!group) return state
    return {
      ...state,
      groups: { ...state.groups, [groupId]: { ...group, ...patch } },
    }
  },
  [BoardCardsMessageType.UPDATE_CARD_POSITION]: (state, action) => {
    const { cardId, position, column } = action
    return utils.updateCard(state, cardId, card => ({
      ...card,
      position,
      column,
    }))
  },
  [BoardCardsMessageType.UPDATE_GROUP_POSITION]: (state, action) => {
    const { groupId, position, column } = action
    const group = state.groups[groupId]
    if (!group) return state

    // Member cards keep their own `column` (the column each came from), so a
    // move only relocates the group itself.
    return {
      ...state,
      groups: { ...state.groups, [groupId]: { ...group, position, column } },
    }
  },
  [BoardCardsMessageType.DELETE_ORPHANED_CARDS]: (state, action) => {
    const { cardIds, groupIds } = action
    const cardIdSet = new Set(cardIds)
    const groupIdSet = new Set(groupIds)

    const newCards = { ...state.cards }
    for (const id of cardIdSet) {
      delete newCards[id]
    }

    const newGroups = { ...state.groups }
    for (const id of groupIdSet) {
      delete newGroups[id]
    }

    return { ...state, cards: newCards, groups: newGroups }
  },
  [BoardCardsInternalActionType.RESYNC_CARDS]: (state, action) => {
    const newState = utils.createInitialState(
      action.board,
      state.sort,
      state.filter,
    )
    return newState
  },
}
