// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import prisma from '@/clients/prisma'
import type { Prisma } from '@prisma/client'

type Tx = Prisma.TransactionClient

/**
 * Changes a board's groups or columns, one person at a time, so what `change`
 * reads is still true when it writes. The lock is Postgres's own kind for this
 * rather than the board's row: a vote or an edit locks its card and then the
 * board, so holding the board while waiting for a card would deadlock with them.
 * It lets go by itself when the transaction ends.
 */
export function withBoardLock<T>(
  boardId: string,
  change: (tx: Tx) => Promise<T>,
) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${boardId}, 0))`
    return change(tx)
  })
}

/**
 * For adding to a board while it can't be changed that way. People adding at the
 * same time don't wait for each other.
 */
export function withSharedBoardLock<T>(
  boardId: string,
  add: (tx: Tx) => Promise<T>,
) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${boardId}, 0))`
    return add(tx)
  })
}
