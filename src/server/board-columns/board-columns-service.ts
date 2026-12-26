'use server'

import * as repository from './board-columns-repository'
import { hasOnlyHexColors } from './utils'
import { BoardRole } from '@/enums'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { ForbiddenError } from '@/lib/errors'
import { boardAccessService } from '@/server/board-access'
import * as cardRepository from '@/server/card/card-repository'
import type { UpdateBoardColumn } from './types'

export async function saveBoardColumns(
  inputColumns: UpdateBoardColumn[],
  originalColumns: UpdateBoardColumn[],
  boardSettingsId: string,
  boardId: string,
) {
  const userId = await getSessionUserIdOrCookie()
  const board = await boardAccessService.requireBoardRole(
    boardId,
    userId,
    BoardRole.FACILITATOR,
  )
  if (board.settings?.id !== boardSettingsId) throw new ForbiddenError()
  if (!inputColumns.every(column => hasOnlyHexColors(column))) {
    throw new ForbiddenError('A column color has to be a hex color')
  }

  const updatedColumnIds = new Set(
    inputColumns
      .map(col => String(col.id))
      .filter(id => id !== '' && id !== 'new'),
  )
  const columnsToDelete = originalColumns.filter(
    col =>
      String(col.id) !== '' &&
      String(col.id) !== 'new' &&
      !updatedColumnIds.has(String(col.id)),
  )

  const deleteOperations = columnsToDelete.map(col => String(col.id))
  const createOperations = inputColumns
    .filter(col => col.isNew)
    .map(col => ({
      boardSettingsId,
      index: col.index,
      columnType: col.columnType,
      label: col.label,
      emoji: col.emoji,
      tagline: col.tagline,
      placeholder: col.placeholder,
      lightBg: col.lightBg,
      lightBorder: col.lightBorder,
      lightTitleBg: col.lightTitleBg,
      lightTitleText: col.lightTitleText,
      darkBg: col.darkBg,
      darkBorder: col.darkBorder,
      darkTitleBg: col.darkTitleBg,
      darkTitleText: col.darkTitleText,
    }))
  const updateOperations = inputColumns
    .filter(col => !col.isNew)
    .map(col => ({
      id: String(col.id),
      data: {
        index: col.index,
        columnType: col.columnType,
        label: col.label,
        emoji: col.emoji,
        tagline: col.tagline,
        placeholder: col.placeholder,
        lightBg: col.lightBg,
        lightBorder: col.lightBorder,
        lightTitleBg: col.lightTitleBg,
        lightTitleText: col.lightTitleText,
        darkBg: col.darkBg,
        darkBorder: col.darkBorder,
        darkTitleBg: col.darkTitleBg,
        darkTitleText: col.darkTitleText,
      },
    }))

  const originalColumnTypeById = new Map(
    originalColumns.map(col => [String(col.id), col.columnType]),
  )
  const cardColumnMigrations = updateOperations
    .filter(op => originalColumnTypeById.get(op.id) !== op.data.columnType)
    .map(op => ({
      from: originalColumnTypeById.get(op.id)!,
      to: op.data.columnType,
    }))

  await Promise.all([
    repository.deleteManyByIds(deleteOperations, boardSettingsId),
    repository.createMany(createOperations),
    repository.updateMany(updateOperations, boardSettingsId),
    cardRepository.updateManyCardColumnTypes(boardId, cardColumnMigrations),
  ])
  const allColumns = await repository.findManyByBoardSettingsId(boardSettingsId)

  return {
    columns: allColumns.toSorted(
      (a: { index: number }, b: { index: number }) => a.index - b.index,
    ),
    cardColumnMigrations,
  }
}
