'use server'

import * as repository from './card-repository'
import { publishMessageToChannel } from '@/lib/ably'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { boardAccessService } from '@/server/board-access'
import type {
  CreateCardParams,
  EditCardContentParams,
  MarkCardDiscussedParams,
  UpdateCardPositionParams,
} from '@/types'

// Only its writer can change or delete a card. Sent from here and not by their
// browser, or it would say who that is.
const tellEveryone = (boardId: string, type: string, payload: object) =>
  publishMessageToChannel(boardId, { data: { type, payload } })

export async function deleteCardById(cardId: string, userId: string) {
  const card = await repository.deleteCardById(cardId, userId)
  await tellEveryone(card.retroSessionId, 'DELETE_CARD', { cardId })
  return card
}

export async function deleteCardsByBoardId(boardId: string) {
  return repository.deleteCardsByBoardId(boardId)
}

export async function deleteCardsByIds(cardIds: string[]) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardAccess(cardIds, userId)

  return repository.deleteCardsByIds(cardIds)
}

export async function createCard(params: CreateCardParams) {
  return repository.createCard(params)
}

export async function editCardContent(params: EditCardContentParams) {
  const card = await repository.editCardContent(params)
  await tellEveryone(card.retroSessionId, 'UPDATE_CARD', {
    cardId: card.id,
    patch: { content: card.content },
  })
  return card
}

export async function markCardDiscussed(params: MarkCardDiscussedParams) {
  return repository.markCardDiscussed(params)
}

export async function upvoteCard(params: { cardId: string; userId: string }) {
  const foundCard = await repository.getCardById(params.cardId)

  if (!foundCard) throw new Error('Card not found')

  const hasUpvoted = foundCard.upvotedBy.includes(params.userId)

  const updatedUpvotedBy = hasUpvoted
    ? foundCard.upvotedBy.filter(u => u !== params.userId)
    : [...foundCard.upvotedBy, params.userId]

  return repository.upvoteCard({
    cardId: params.cardId,
    upvotedBy: updatedUpvotedBy,
  })
}

export async function deleteCompletedCardsByBoardId(boardId: string) {
  return repository.deleteCompletedCardsByBoardId(boardId)
}

export async function deleteCompletedCardsOlderThanNDays(days = 7) {
  return repository.deleteCompletedCardsOlderThanNDays(days)
}

export async function deleteCompletedCardsOlderThanNDaysByBoardId(
  boardId: string,
  days = 7,
) {
  return repository.deleteCompletedCardsOlderThanNDaysByBoardId(boardId, days)
}

export async function updateCardPosition(params: UpdateCardPositionParams) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardAccess([params.cardId], userId)

  return repository.updateCardPosition(params)
}
