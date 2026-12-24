'use server'

import * as repository from './board-repository'
import { BoardRole } from '@/enums'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { hasMinimumRole } from '@/lib/roles'
import { canOpenBoard } from '@/server/board-access/utils'
import { boardAccessRequestService } from '@/server/board-access-request'
import { canvasService } from '@/server/canvas'
import { userService } from '@/server/user'
import type { CreateBoardProps } from './types'

type OpenedBoard = NonNullable<
  Awaited<ReturnType<typeof repository.findBoardById>>
>

export async function getBoardById(id: string) {
  return openBoard(id, await repository.getOrCreateBoardById(id))
}

/**
 * For a tab that has the board open already. If it was deleted meanwhile this
 * returns nothing, where `getBoardById` would make a new, empty one.
 */
export async function getOpenBoardAgain(id: string) {
  const board = await repository.findBoardById(id)
  return board ? openBoard(id, board) : undefined
}

async function openBoard(id: string, board: OpenedBoard) {
  const userId = await getSessionUserIdOrCookie()
  const boardTier = board.settings?.members.find(
    member => member.role === 'OWNER',
  )?.user.paymentTier

  if (board.settings && !canOpenBoard(board.settings, userId)) {
    const requestStatus = await boardAccessRequestService.getUserRequestStatus(
      userId,
      board.settings.id,
    )

    return {
      authorized: false,
      board: undefined,
      access: {
        settingsId: board.settings.id,
        boardId: id,
        boardName: board.name ?? id,
        requestStatus,
      },
    }
  }

  if (board.settings) (board.settings as any).boardTier = boardTier

  return {
    authorized: !!board,
    boardTier: boardTier,
    board,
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
  if (data.isCanvas) await canvasService.requireCanvasPlan(data.ownerId)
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
