// Deliberately NOT a 'use server' module: every export of one becomes a server
// action clients can call, and these take the user id on trust.
import prisma from '@/clients/prisma'

// Starts that a paid plan covered have no number.
const HAS_FREE_NUMBER = { freeNumber: { gte: 1 } }

export async function findPaymentTiers(userIds: string[]) {
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, paymentTier: true },
  })
  return new Map(users.map(user => [user.id, user.paymentTier]))
}

export async function countFreeStarts(userId: string) {
  return prisma.guidedRetroStart.count({
    where: { userId, ...HAS_FREE_NUMBER },
  })
}

/**
 * The free ones this person has used, and anyone's recent ones on this board.
 * One query, so that a start being recorded meanwhile shows up in both or
 * neither.
 */
export async function findStarts(userId: string, boardId: string, since: Date) {
  return prisma.guidedRetroStart.findMany({
    where: {
      OR: [
        { userId, ...HAS_FREE_NUMBER },
        { boardId, startedAt: { gte: since } },
      ],
    },
    select: { userId: true, freeNumber: true, boardId: true, startedAt: true },
  })
}

export async function wasStartedSince(boardId: string, since: Date) {
  const start = await prisma.guidedRetroStart.findFirst({
    where: { boardId, startedAt: { gte: since } },
    select: { id: true },
  })
  return !!start
}

/** On a board whose owner pays: nothing to count, and its settings are theirs. */
export async function recordPaidStart(start: {
  userId: string
  boardId: string
}) {
  await prisma.guidedRetroStart.create({ data: start, select: { id: true } })
}

/**
 * Also turns the board's Guided Mode on. That setting is locked on a free
 * board, so it only shows once its owner upgrades: the board then keeps what
 * it was already using.
 *
 * Resolves false if another start of theirs took this number first.
 */
export async function recordStart(start: {
  userId: string
  boardId: string
  freeNumber?: number
}) {
  const [{ count }] = await prisma.$transaction([
    prisma.guidedRetroStart.createMany({ data: start, skipDuplicates: true }),
    prisma.boardSettings.update({
      where: { retroSessionId: start.boardId },
      data: { isGuidedModeEnabled: true },
      select: { id: true },
    }),
  ])
  return count === 1
}
