'use server'

import * as repository from './board-repository'
import { BoardRole } from '@/enums'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { hasMinimumRole } from '@/lib/roles'
import { canOpenBoard } from '@/server/board-access/utils'
import { boardAccessRequestService } from '@/server/board-access-request'
import { getInviteFor } from '@/server/board-invite/utils'
import { withoutWriter } from '@/server/card/anonymous'
import { userService } from '@/server/user'
import { includesCanvas } from '@/utils/canvas/plan'
import type { BoardWithAccess, CreateBoardProps } from './types'

type OpenedBoard = NonNullable<
  Awaited<ReturnType<typeof repository.findBoardById>>
>

export async function getBoardById(id: string) {
  return openBoard(await repository.getOrCreateBoardById(id))
}

/**
 * For a tab that has the board open already. If it was deleted meanwhile this
 * returns nothing, where `getBoardById` would make a new, empty one.
 */
export async function getOpenBoardAgain(id: string) {
  const board = await repository.findBoardById(id)
  return board ? openBoard(board) : undefined
}

/** For the page where people add notes from their phone. Never makes a board. */
export async function getBoardForNotes(id: string) {
  const userId = await getSessionUserIdOrCookie()
  const board = await repository.findBoardForNotes(id, userId)
  if (!board) return

  const access = await findRefusal(board, userId)
  if (access) return { access }

  const { isCanvas = false, canvasAnonymous = false } = board.settings ?? {}
  return {
    board: {
      id: board.id,
      name: board.name ?? board.id,
      isCanvas,
      isAnonymous: canvasAnonymous,
      isLocked: isCanvas && !includesCanvas(getOwnerTier(board.settings)),
    },
  }
}

const getOwnerTier = (settings: BoardWithAccess['settings']) =>
  settings?.members.find(member => member.role === 'OWNER')?.user.paymentTier

// What the screen that lets people ask for access needs, if they have none.
async function findRefusal(
  { id, name, settings }: BoardWithAccess,
  userId: string,
) {
  if (!settings || canOpenBoard(settings, userId)) return

  return {
    settingsId: settings.id,
    boardId: id,
    boardName: name ?? id,
    requestStatus: await boardAccessRequestService.getUserRequestStatus(
      userId,
      settings.id,
    ),
  }
}

async function openBoard(board: OpenedBoard) {
  const userId = await getSessionUserIdOrCookie()
  const boardTier = getOwnerTier(board.settings)

  const access = await findRefusal(board, userId)
  if (access) return { authorized: false, board: undefined, access }

  return {
    authorized: !!board,
    boardTier: boardTier,
    board: {
      ...board,
      settings: board.settings && {
        ...board.settings,
        boardTier,
        invite: getInviteFor(board.settings, userId),
      },
      cards: board.cards.map(card => withoutWriter(card, userId)),
    },
  }
}

export async function deleteBoardsOlderThanNDays(days = 30) {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - days)
  return repository.deleteBoardsOlderThanDate(cutoffDate)
}

export async function getAllTempOrgBoards() {
  return repository.getAllTempOrgBoards()
}

export async function deleteManyBoardsByIds(boardIds: string[]) {
  return repository.deleteManyBoardsByIds(boardIds)
}

export async function checkBoardAvailability(boardId: string) {
  const existingBoard = await repository.getBoardByName(boardId)
  return !existingBoard
}

export async function createBoard(data: CreateBoardProps) {
  return repository.createBoard(data)
}

export async function updateBoardName(
  boardId: string,
  settingsId: string,
  userId: string,
  name: string,
) {
  const trimmed = name.trim()
  if (!trimmed) {
    return { error: 'INVALID_NAME', message: 'Board name cannot be empty' }
  }

  const userBoardRole = await userService.getUserBoardRole(userId, settingsId)
  if (!hasMinimumRole(BoardRole.ADMIN, userBoardRole)) {
    return {
      error: 'INSUFFICIENT_PERMISSIONS',
      message: 'User does not have permission to rename this board',
    }
  }

  try {
    const updated = await repository.updateBoardName(
      boardId,
      settingsId,
      trimmed,
    )
    return { name: updated.name }
  } catch {
    return { error: 'UPDATE_FAILED', message: 'Failed to update board name' }
  }
}
