// Deliberately NOT a 'use server' module: every export of one becomes a server
// action clients can call, and these take the user id on trust.
import prisma from '@/clients/prisma'
import { decodeBoardId } from '@/lib/board-id'
import type { Prisma } from '@prisma/client'

const boardFor = (userId: string) =>
  ({
    id: true,
    settings: {
      select: {
        id: true,
        isPrivate: true,
        privateOpenAccess: true,
        ownerId: true,
        isCanvas: true,
        members: {
          where: { userId },
          select: { role: true, user: { select: { id: true } } },
        },
      },
    },
  }) satisfies Prisma.RetroSessionSelect

export async function findBoard(boardId: string, userId: string) {
  return prisma.retroSession.findUnique({
    where: { id: decodeBoardId(boardId) },
    select: boardFor(userId),
  })
}

export async function findCardBoards(cardIds: string[], userId: string) {
  const cards = await prisma.card.findMany({
    where: { id: { in: cardIds } },
    select: { retroSession: { select: boardFor(userId) } },
  })
  return cards.map(card => card.retroSession)
}

export async function findCardGroupBoards(groupIds: string[], userId: string) {
  const groups = await prisma.cardGroup.findMany({
    where: { id: { in: groupIds } },
    select: { retroSession: { select: boardFor(userId) } },
  })
  return groups.map(group => group.retroSession)
}

export async function findCommentBoards(commentIds: string[], userId: string) {
  const comments = await prisma.comment.findMany({
    where: { id: { in: commentIds } },
    select: {
      card: { select: { retroSession: { select: boardFor(userId) } } },
    },
  })
  return comments.map(comment => comment.card.retroSession)
}

export async function findActionItem(actionItemId: string, userId: string) {
  const actionItem = await prisma.actionItem.findUnique({
    where: { id: actionItemId },
    select: {
      assignedToId: true,
      card: { select: { retroSession: { select: boardFor(userId) } } },
    },
  })
  return (
    actionItem && {
      assignedToId: actionItem.assignedToId,
      board: actionItem.card.retroSession,
    }
  )
}
