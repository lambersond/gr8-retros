// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import * as repository from './canvas-repository'
import { BoardRole } from '@/enums'
import { publishMessageToChannel } from '@/lib/ably'
import { ForbiddenError } from '@/lib/errors'
import { boardAccessService } from '@/server/board-access'
import { withoutWriter } from '@/server/card/anonymous'
import { includesCanvas } from '@/utils/canvas/plan'
import type { AddNotesParams } from './types'
import type { BoardForUser } from '@/server/board-access/types'
import type { NoteColors, Places } from '@/utils/canvas/types'

async function requirePlan(boardId: string) {
  if (!includesCanvas(await repository.findOwnerTier(boardId))) {
    throw new ForbiddenError("The owner's plan has no canvas")
  }
}

/**
 * A canvas can only be changed while its owner has a plan. Without one, people
 * can still look around, and go back to the columns. Those always pass.
 */
export async function requireUnlocked(board: BoardForUser) {
  if (board.settings?.isCanvas) await requirePlan(board.id)
}

// Every tab loads the board again.
const tellEveryone = (boardId: string) =>
  publishMessageToChannel(boardId, { data: { type: 'BOARD_CHANGED' } })

export async function addNotes(params: AddNotesParams) {
  const board = await boardAccessService.requireBoardAccess(
    params.boardId,
    params.creatorId,
  )
  await requireUnlocked(board)

  const { cards, newColumns } = await repository.addNotes({
    ...params,
    boardId: board.id,
  })
  const messages = cards.map(card => ({
    type: 'ADD_CARD',
    payload: withoutWriter(card),
  }))
  await publishMessageToChannel(
    board.id,
    [
      ...(newColumns ? [{ type: 'UPDATE_COLUMNS', payload: newColumns }] : []),
      ...messages,
    ].map(data => ({ data })),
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

/** Gives notes another color. Like moving them, anyone can do it. */
export async function colorNotes(
  boardId: string,
  userId: string,
  colors: NoteColors,
) {
  const board = await boardAccessService.requireBoardAccess(boardId, userId)
  await requireUnlocked(board)

  await repository.colorNotes(board.id, colors)
  await publishMessageToChannel(
    board.id,
    Object.entries(colors).map(([cardId, color]) => ({
      data: { type: 'UPDATE_CARD', payload: { cardId, patch: { color } } },
    })),
  )
}

const requireFacilitator = (boardId: string, userId: string) =>
  boardAccessService.requireBoardRole(boardId, userId, BoardRole.FACILITATOR)

/**
 * Switches everyone to the canvas or back to the columns. They hear of it even
 * if it was done before, in case that didn't come through.
 */
export async function switchView(
  boardId: string,
  userId: string,
  isCanvas: boolean,
) {
  const board = await requireFacilitator(boardId, userId)
  if (isCanvas) {
    await requirePlan(board.id)
    await repository.showCanvas(board.id)
  } else {
    await repository.showColumns(board.id)
  }
  await tellEveryone(board.id)
}

/** For when the setting is turned off while everyone is on the canvas. */
export async function endCanvas(boardId: string) {
  await repository.showColumns(boardId)
  await tellEveryone(boardId)
}

/** Switches everyone to the columns, with one for each group on the canvas. */
export async function turnIntoColumns(boardId: string, userId: string) {
  const board = await requireFacilitator(boardId, userId)
  await repository.turnIntoColumns(board.id)
  await tellEveryone(board.id)
}
