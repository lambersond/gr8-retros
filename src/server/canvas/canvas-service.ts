// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import * as repository from './canvas-repository'
import { BoardRole } from '@/enums'
import { publishMessageToChannel } from '@/lib/ably'
import { ForbiddenError } from '@/lib/errors'
import { boardAccessService } from '@/server/board-access'
import { isPaidTier } from '@/utils/payment-tier'
import type { AddNotesParams } from './types'
import type { BoardForUser } from '@/server/board-access/types'
import type { Places } from '@/utils/canvas/types'

/** Starting a canvas takes a plan. Joining one doesn't. */
export async function requireCanvasPlan(ownerId: string) {
  if (!isPaidTier(await repository.findPaymentTier(ownerId))) {
    throw new ForbiddenError('Canvas boards need a paid plan')
  }
}

/**
 * A canvas can only be changed while its owner has a plan. Without one, people
 * can still look around, and turn it into columns. Other boards always pass.
 */
export async function requireUnlocked(board: BoardForUser) {
  if (!board.settings?.isCanvas) return
  if (!isPaidTier(await repository.findOwnerTier(board.id))) {
    throw new ForbiddenError('This canvas is locked')
  }
}

export async function addNotes(params: AddNotesParams) {
  const board = await boardAccessService.requireBoardAccess(
    params.boardId,
    params.creatorId,
  )
  await requireUnlocked(board)

  const cards = await repository.addNotes({ ...params, boardId: board.id })
  await publishMessageToChannel(
    board.id,
    cards.map(card => ({ data: { type: 'ADD_CARD', payload: card } })),
  )
  return cards
}

/** Puts notes and groups somewhere else on the canvas. */
export async function movePlaces(
  boardId: string,
  userId: string,
  places: Places,
) {
  const board = await boardAccessService.requireBoardAccess(boardId, userId)
  await requireUnlocked(board)

  await repository.movePlaces(board.id, places)
  await publishMessageToChannel(board.id, {
    data: { type: 'MOVE_ITEMS', payload: { places } },
  })
}

/**
 * Turns a canvas into a standard board, with a column for each group. Everyone
 * hears of it even if it was done before, in case that didn't come through.
 */
export async function turnIntoColumns(boardId: string, userId: string) {
  const board = await boardAccessService.requireBoardRole(
    boardId,
    userId,
    BoardRole.FACILITATOR,
  )
  await repository.turnIntoColumns(board.id)
  await publishMessageToChannel(board.id, { data: { type: 'BOARD_CHANGED' } })
}
