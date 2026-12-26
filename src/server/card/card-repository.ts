/* eslint-disable unicorn/no-null */
'use server'

import prisma from '@/clients/prisma'
import { decodeBoardId } from '@/lib/board-id'
import type {
  CreateCardParams,
  EditCardContentParams,
  MarkCardDiscussedParams,
  UpdateCardPositionParams,
  UpvoteCardParams,
} from '@/types'

// Anyone on the board can change these about a card, and so gets it back. It may
// not say who wrote it.
const HIDDEN = { creatorId: true } as const

export async function getCardById(cardId: string) {
  return prisma.card.findUnique({
    where: { id: cardId },
    include: { actionItems: true },
  })
}

export async function createCard(params: CreateCardParams) {
  const boardId = decodeBoardId(params.boardId)
  return prisma.$transaction(async tx => {
    const [cardMaxResult, groupMaxResult] = await Promise.all([
      tx.card.aggregate({
        where: {
          retroSessionId: boardId,
          column: params.column,
          cardGroupId: null,
        },
        _max: { position: true },
      }),
      tx.cardGroup.aggregate({
        where: { retroSessionId: boardId, column: params.column },
        _max: { position: true },
      }),
    ])
    const maxPosition = Math.max(
      cardMaxResult._max.position ?? 0,
      groupMaxResult._max.position ?? 0,
    )
    const nextPosition = Math.ceil(maxPosition) + 1

    const card = await tx.card.create({
      data: {
        retroSessionId: boardId,
        column: params.column,
        content: params.content,
        creatorId: params.creatorId,
        createdBy: params.creatorName,
        position: nextPosition,
      },
      include: { actionItems: true },
    })

    await tx.retroSession.update({
      where: { id: boardId },
      data: { updatedAt: new Date() },
    })

    return card
  })
}

export async function editCardContent(params: EditCardContentParams) {
  return prisma.card.update({
    where: { id: params.cardId, creatorId: params.userId },
    data: {
      content: params.newContent,
      retroSession: {
        update: {
          updatedAt: new Date(),
        },
      },
    },
    include: { actionItems: true },
  })
}

export async function markCardDiscussed(params: MarkCardDiscussedParams) {
  return prisma.card.update({
    where: { id: params.cardId },
    data: {
      isDiscussed: params.isDiscussed,
      retroSession: {
        update: {
          updatedAt: new Date(),
        },
      },
    },
    omit: HIDDEN,
    include: { actionItems: true },
  })
}

export async function upvoteCard(params: UpvoteCardParams) {
  return prisma.card.update({
    where: { id: params.cardId },
    data: {
      upvotedBy: params.upvotedBy,
      retroSession: {
        update: {
          updatedAt: new Date(),
        },
      },
    },
    omit: HIDDEN,
    include: { actionItems: true },
  })
}

export async function updateManyCardColumnTypes(
  boardId: string,
  migrations: { from: string; to: string }[],
) {
  if (migrations.length === 0) return
  const id = decodeBoardId(boardId)
  return Promise.all(
    migrations.flatMap(({ from, to }) => {
      const move = {
        where: { retroSessionId: id, column: from },
        data: { column: to },
      }
      return [prisma.card.updateMany(move), prisma.cardGroup.updateMany(move)]
    }),
  )
}

export async function deleteCardsByBoardId(boardId: string) {
  return prisma.card.deleteMany({
    where: { retroSessionId: decodeBoardId(boardId) },
  })
}

export async function deleteCardById(cardId: string, creatorId: string) {
  return prisma.card.delete({
    where: { id: cardId, creatorId },
  })
}

export async function deleteCardsByIds(cardIds: string[]) {
  if (cardIds.length === 0) return { count: 0 }
  return prisma.card.deleteMany({
    where: { id: { in: cardIds } },
  })
}

export async function deleteCompletedCardsByBoardId(boardId: string) {
  return prisma.card.deleteMany({
    where: {
      retroSessionId: decodeBoardId(boardId),
      AND: [
        { isDiscussed: true },
        { actionItems: { every: { isDone: true } } },
      ],
    },
  })
}

export async function deleteCompletedCardsOlderThanNDays(days = 7) {
  const nDaysAgo = new Date()
  nDaysAgo.setDate(nDaysAgo.getDate() - days)
  nDaysAgo.setHours(0, 0, 0, 0)

  return prisma.card.deleteMany({
    where: {
      createdAt: {
        lt: nDaysAgo,
      },
      isDiscussed: true,
      actionItems: {
        every: { isDone: true },
      },
    },
  })
}

export async function deleteCompletedCardsOlderThanNDaysByBoardId(
  boardId: string,
  days = 7,
) {
  const nDaysAgo = new Date()
  nDaysAgo.setDate(nDaysAgo.getDate() - days)
  nDaysAgo.setHours(0, 0, 0, 0)

  return prisma.card.deleteMany({
    where: {
      retroSessionId: boardId,
      createdAt: {
        lt: nDaysAgo,
      },
      isDiscussed: true,
      actionItems: {
        every: { isDone: true },
      },
    },
  })
}

export async function updateCardPosition(params: UpdateCardPositionParams) {
  return prisma.card.update({
    where: { id: params.cardId },
    data: { position: params.position, column: params.column },
    omit: HIDDEN,
    include: { actionItems: true },
  })
}
