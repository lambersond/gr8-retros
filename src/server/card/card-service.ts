'use server'

import * as repository from './card-repository'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { boardAccessService } from '@/server/board-access'
import * as cardGroupRepository from '@/server/card-group/card-group-repository'
import type {
  AddCardToGroupParams,
  CreateCardParams,
  EditCardContentParams,
  MarkCardDiscussedParams,
  RemoveCardFromGroupParams,
  UpdateCardPositionParams,
} from '@/types'

export async function deleteCardById(cardId: string, userId: string) {
  return repository.deleteCardById(cardId, userId)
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
  return repository.editCardContent(params)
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

export async function addCardToGroup(params: AddCardToGroupParams) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardAccess([params.cardId], userId)

  const [card, group] = await Promise.all([
    repository.getCardById(params.cardId),
    cardGroupRepository.getCardGroupById(params.cardGroupId),
  ])
  if (!card) throw new Error('Card not found')
  if (card.retroSessionId !== group?.retroSessionId) {
    throw new Error('Card and group must belong to the same board')
  }
  if (card.cardGroupId === params.cardGroupId) return card
  return repository.addCardToGroup(params)
}

export async function removeCardFromGroup(params: RemoveCardFromGroupParams) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardAccess([params.cardId], userId)

  const card = await repository.getCardById(params.cardId)
  if (!card) throw new Error('Card not found')
  if (!card.cardGroupId) return card
  return repository.removeCardFromGroup(params)
}
