/* eslint-disable unicorn/no-null */
// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import { nameAfterCard } from './default-name'
import { restoreGroupCards } from './restore-utils'
import prisma from '@/clients/prisma'
import { decodeBoardId } from '@/lib/board-id'
import type {
  EditCardGroupParams,
  GroupCardsParams,
  JoinCardGroupParams,
  LeaveCardGroupParams,
  MergeCardGroupsParams,
  RestoredCard,
} from '@/types'
import type { Prisma } from '@prisma/client'

type Tx = Prisma.TransactionClient

/**
 * Changes a board's groups, one person at a time, so what `change` reads is
 * still true when it writes. The lock is Postgres's own kind for this rather
 * than the board's row: a vote or an edit locks its card and then the board, so
 * holding the board while waiting for a card would deadlock with them. It lets
 * go by itself when the transaction ends.
 */
function changeGroups<T>(boardId: string, change: (tx: Tx) => Promise<T>) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${boardId}, 0))`
    return change(tx)
  })
}

const findCard = (tx: Tx, boardId: string, cardId: string) =>
  tx.card.findFirst({
    where: { id: cardId, retroSessionId: boardId },
    select: { id: true, content: true, cardGroupId: true },
  })

// Without a group id: still on its own.
const isStillIn = (card: { cardGroupId: string | null }, groupId?: string) =>
  (card.cardGroupId ?? undefined) === groupId

// Moves cards into a group and returns it, with every card in it.
async function putInGroup(tx: Tx, groupId: string, cardIds: string[]) {
  await tx.card.updateMany({
    where: { id: { in: cardIds } },
    data: { cardGroupId: groupId, position: null },
  })
  const { cards, ...group } = await tx.cardGroup.findUniqueOrThrow({
    where: { id: groupId },
    include: { cards: { select: { id: true }, orderBy: { createdAt: 'asc' } } },
  })
  return { ...group, cardIds: cards.map(card => card.id) }
}

// It takes two to make a group. Ends one that a card was taken out of if that
// leaves fewer, sending the card still in it back to the column it came from.
async function endIfTooSmall(tx: Tx, boardId: string, groupId?: string) {
  if (!groupId) return
  const group = await tx.cardGroup.findFirst({
    where: { id: groupId, retroSessionId: boardId },
    include: { cards: { select: { id: true, column: true } } },
  })
  // Ended before, but whoever is trying again never heard so.
  if (!group) return { groupId, restoredCards: [] }
  if (group.cards.length > 1) return

  const restoredCards = await restoreGroupCards(tx, group, group.cards)
  await tx.cardGroup.delete({ where: { id: groupId } })
  return { groupId, restoredCards }
}

/**
 * Puts two cards together. If someone has just put the target in a group, the
 * card joins that one. Changes nothing, and returns nothing, if the card itself
 * is no longer where it was picked up.
 */
export async function groupCards(params: GroupCardsParams) {
  const { boardId, cardId, targetCardId, fromGroupId } = params
  if (cardId === targetCardId) return

  return changeGroups(boardId, async tx => {
    const card = await findCard(tx, boardId, cardId)
    const target = await findCard(tx, boardId, targetCardId)
    if (!card || !target) return

    const isTogether =
      !!target.cardGroupId && target.cardGroupId === card.cardGroupId
    if (!isTogether && !isStillIn(card, fromGroupId)) return

    const { id } = target.cardGroupId
      ? { id: target.cardGroupId }
      : await tx.cardGroup.create({
          data: {
            retroSessionId: boardId,
            column: params.column,
            position: params.position,
            label: params.label || nameAfterCard(target.content),
          },
        })
    return {
      group: await putInGroup(tx, id, [cardId, targetCardId]),
      ended: await endIfTooSmall(tx, boardId, fromGroupId),
    }
  })
}

/** Returns nothing if the card or the group is no longer where it was. */
export async function joinCardGroup(params: JoinCardGroupParams) {
  const { boardId, cardId, cardGroupId, fromGroupId } = params

  return changeGroups(boardId, async tx => {
    const card = await findCard(tx, boardId, cardId)
    const group = await tx.cardGroup.findFirst({
      where: { id: cardGroupId, retroSessionId: boardId },
      select: { id: true },
    })
    if (!card || !group) return

    const isIn = card.cardGroupId === cardGroupId
    if (!isIn && !isStillIn(card, fromGroupId)) return

    return {
      group: await putInGroup(tx, cardGroupId, [cardId]),
      ended: await endIfTooSmall(tx, boardId, fromGroupId),
    }
  })
}

/** Returns nothing if the card is no longer in the group. */
export async function leaveCardGroup(params: LeaveCardGroupParams) {
  const { boardId, cardId, fromGroupId } = params

  return changeGroups(boardId, async tx => {
    const card = await tx.card.findFirst({
      where: { id: cardId, retroSessionId: boardId, cardGroupId: fromGroupId },
      select: { id: true, column: true, cardGroup: true },
    })
    if (!card?.cardGroup) return

    const left = await restoreGroupCards(tx, card.cardGroup, [card])
    const ended = await endIfTooSmall(tx, boardId, fromGroupId)
    return {
      isEnded: !!ended,
      restoredCards: [...left, ...(ended?.restoredCards ?? [])],
    }
  })
}

/**
 * Moves everything in the source group into the target and ends the source. The
 * result is called `label`, or else what the target was, or else the source.
 * Returns nothing if either group is gone.
 */
export async function mergeCardGroups(params: MergeCardGroupsParams) {
  const { boardId, sourceGroupId, targetGroupId, label } = params

  return changeGroups(boardId, async tx => {
    const groups = await tx.cardGroup.findMany({
      where: {
        id: { in: [sourceGroupId, targetGroupId] },
        retroSessionId: boardId,
      },
      include: { cards: { select: { id: true } } },
    })
    const source = groups.find(group => group.id === sourceGroupId)
    const target = groups.find(group => group.id === targetGroupId)
    if (!source || !target || source === target) return

    await tx.cardGroup.update({
      where: { id: targetGroupId },
      data: { label: label ?? (target.label || source.label) },
    })
    const movedCardIds = source.cards.map(card => card.id)
    const group = await putInGroup(tx, targetGroupId, movedCardIds)
    await tx.cardGroup.delete({ where: { id: sourceGroupId } })
    return {
      group,
      movedCardIds,
      ended: { groupId: sourceGroupId, restoredCards: [] },
    }
  })
}

// Moving a group leaves its cards' own `column` alone: that's the column each
// card came from, which the group displays and ungrouping restores.
export async function editCardGroup(params: EditCardGroupParams) {
  return prisma.cardGroup.update({
    where: { id: params.cardGroupId },
    data: {
      ...(params.label !== undefined && { label: params.label }),
      ...(params.position !== undefined && { position: params.position }),
      ...(params.column !== undefined && { column: params.column }),
    },
  })
}

/** Renames a group unless its name has changed meanwhile. */
export async function replaceCardGroupLabel(
  cardGroupId: string,
  from: string,
  label: string,
) {
  const { count } = await prisma.cardGroup.updateMany({
    where: { id: cardGroupId, label: from },
    data: { label },
  })
  return count > 0
}

// Dissolves the group, sending each card back to the column it came from.
// Returns where every card landed so clients can mirror it exactly.
export async function deleteCardGroup(
  cardGroupId: string,
): Promise<RestoredCard[]> {
  return prisma.$transaction(async tx => {
    const group = await tx.cardGroup.findUnique({
      where: { id: cardGroupId },
      include: { cards: true },
    })

    if (!group) return []

    const restored = await restoreGroupCards(tx, group, group.cards)
    await tx.cardGroup.delete({ where: { id: cardGroupId } })
    return restored
  })
}

// A group down to its last card dissolves the same way.
export async function deleteEmptyCardGroup(
  cardGroupId: string,
): Promise<RestoredCard[]> {
  return deleteCardGroup(cardGroupId)
}

export async function getCardGroupById(cardGroupId: string) {
  return prisma.cardGroup.findUnique({
    where: { id: cardGroupId },
    include: {
      cards: true,
      retroSession: {
        select: { settings: { select: { aiCardGroupNamingEnabled: true } } },
      },
    },
  })
}

export async function deleteCardGroupsByIds(groupIds: string[]) {
  if (groupIds.length === 0) return { count: 0 }
  return prisma.cardGroup.deleteMany({
    where: { id: { in: groupIds } },
  })
}

export async function getCardGroupsWithCardCount(boardId: string) {
  return prisma.cardGroup.findMany({
    where: { retroSessionId: decodeBoardId(boardId) },
    select: {
      id: true,
      _count: { select: { cards: true } },
    },
  })
}
