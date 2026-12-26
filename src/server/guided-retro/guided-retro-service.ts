// Deliberately NOT a 'use server' module: see guided-retro-repository.ts.
import { subDays, subHours } from 'date-fns'
import * as repository from './guided-retro-repository'
import { getGuidedRetroStatus, getUnusedNumbers } from './utils'
import {
  FREE_GUIDED_RETROS,
  GUIDED_RETRO_MAX_DAYS,
  GUIDED_RETRO_RESTART_HOURS,
} from '@/constants'
import { BoardRole } from '@/enums'
import { decodeBoardId } from '@/lib/board-id'
import { boardAccessService } from '@/server/board-access'
import { includesGuidedRetros } from '@/utils/guided-retros'
import type { GuidedRetroStatus } from './types'

/** What starting a guided retro on this board would take. */
export async function getStatus(
  boardId: string,
  userId: string,
): Promise<GuidedRetroStatus> {
  const { status } = await checkStart(boardId, userId)
  return status
}

/**
 * Records a guided retro, and counts it against the person starting it if it
 * has to be. They can go ahead unless the access that comes back is `used-up`.
 */
export async function start(
  boardId: string,
  userId: string,
): Promise<GuidedRetroStatus> {
  const { board, status, isOwnerPaying, isRestart, unusedNumbers } =
    await checkStart(boardId, userId)
  if (isRestart || status.access === 'used-up') return status

  if (isOwnerPaying) {
    await repository.recordPaidStart({ userId, boardId: board.id })
    return status
  }

  const isFree = status.access === 'free'
  const isRecorded = await repository.recordStart({
    userId,
    boardId: board.id,
    freeNumber: isFree ? unusedNumbers[0] : undefined,
  })
  // A second click or tab got there first, so see where that leaves this one.
  if (!isRecorded) return start(boardId, userId)

  return isFree ? { ...status, remaining: status.remaining - 1 } : status
}

/** Whether one may still be going on. Only the live board knows for sure. */
export async function mayBeRunning(boardId: string) {
  const since = subDays(new Date(), GUIDED_RETRO_MAX_DAYS)
  return repository.wasStartedSince(decodeBoardId(boardId), since)
}

/** Undefined for someone whose plan includes guided retros. */
export async function getFreeRetrosLeft(userId: string) {
  const [tiers, used] = await Promise.all([
    repository.findPaymentTiers([userId]),
    repository.countFreeStarts(userId),
  ])
  if (includesGuidedRetros(tiers.get(userId))) return

  return FREE_GUIDED_RETROS - used
}

async function checkStart(boardId: string, userId: string) {
  const board = await boardAccessService.requireBoardRole(
    boardId,
    userId,
    BoardRole.FACILITATOR,
  )
  const ownerId = board.settings?.ownerId ?? userId
  const restartableSince = subHours(new Date(), GUIDED_RETRO_RESTART_HOURS)

  const [tiers, starts] = await Promise.all([
    repository.findPaymentTiers([userId, ownerId]),
    repository.findStarts(userId, board.id, restartableSince),
  ])
  const isOwnerPaying = includesGuidedRetros(tiers.get(ownerId))
  const isRestart = starts.some(
    ({ boardId: startedOn, startedAt }) =>
      startedOn === board.id && startedAt >= restartableSince,
  )
  const unusedNumbers = getUnusedNumbers(
    starts.filter(({ userId: starter }) => starter === userId),
  )
  const status = getGuidedRetroStatus({
    isIncluded: isOwnerPaying || includesGuidedRetros(tiers.get(userId)),
    isRestart,
    remaining: unusedNumbers.length,
  })

  return { board, status, isOwnerPaying, isRestart, unusedNumbers }
}
