// Guards for everything that reads or changes a board. Each one throws a
// ForbiddenError unless the user may go ahead. Those for cards, groups, comments
// and action items look the board up themselves. Those that take a board id only
// cover that board: check that anything else in the request belongs to it.
//
// Deliberately NOT a 'use server' module: see board-access-repository.ts.
import * as repository from './board-access-repository'
import { canOpenBoard } from './utils'
import { BoardRole } from '@/enums'
import { ForbiddenError } from '@/lib/errors'
import { hasMinimumRole } from '@/lib/roles'
import type { BoardForUser } from './types'

function requireAccessToAll(boards: BoardForUser[], userId: string) {
  if (!boards.every(board => canOpenBoard(board.settings, userId))) {
    throw new ForbiddenError()
  }
}

// Server actions receive whatever a client sends. Prisma drops an `in` filter it
// is given no list for, which would match every row.
function requireIds(ids: string[]) {
  if (!Array.isArray(ids)) throw new ForbiddenError()
}

/** Of the person the board was looked up for. */
export const hasRole = (board: BoardForUser, minimumRole: BoardRole) =>
  hasMinimumRole(minimumRole, board.settings?.members[0]?.role)

export async function requireBoardAccess(
  boardId: string,
  userId: string,
): Promise<BoardForUser> {
  const board = await repository.findBoard(boardId, userId)
  if (!board) throw new ForbiddenError()

  requireAccessToAll([board], userId)
  return board
}

export async function requireBoardRole(
  boardId: string,
  userId: string,
  minimumRole: BoardRole,
): Promise<BoardForUser> {
  const board = await requireBoardAccess(boardId, userId)
  if (!hasRole(board, minimumRole)) throw new ForbiddenError()

  return board
}

/** The Facilitator Actions menu, which anyone can use until a board is claimed. */
export async function requireFacilitatorActions(
  boardId: string,
  userId: string,
): Promise<BoardForUser> {
  const board = await requireBoardAccess(boardId, userId)
  const isClaimed = !!board.settings?.ownerId
  if (isClaimed && !hasRole(board, BoardRole.FACILITATOR)) {
    throw new ForbiddenError()
  }

  return board
}

export async function requireCardAccess(cardIds: string[], userId: string) {
  requireIds(cardIds)
  requireAccessToAll(await repository.findCardBoards(cardIds, userId), userId)
}

export async function requireCardGroupAccess(
  groupIds: string[],
  userId: string,
) {
  requireIds(groupIds)
  requireAccessToAll(
    await repository.findCardGroupBoards(groupIds, userId),
    userId,
  )
}

export async function requireCommentAccess(commentId: string, userId: string) {
  requireAccessToAll(
    await repository.findCommentBoards([commentId], userId),
    userId,
  )
}

export async function requireActionItemAccess(
  actionItemId: string,
  userId: string,
) {
  const actionItem = await repository.findActionItem(actionItemId, userId)
  if (actionItem) requireAccessToAll([actionItem.board], userId)
}

/** People can tick off what is assigned to them, from any board (see /me). */
export async function requireCanCompleteActionItem(
  actionItemId: string,
  userId: string,
) {
  const actionItem = await repository.findActionItem(actionItemId, userId)
  if (!actionItem || actionItem.assignedToId === userId) return

  requireAccessToAll([actionItem.board], userId)
}
