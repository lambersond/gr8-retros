'use server'

import * as repository from './card-group-repository'
import { nameAfterCard } from './default-name'
import { getSessionUserIdOrCookie } from '@/lib/auth-handlers'
import { generateGroupLabel } from '@/server/ai/generate-group-label'
import { boardAccessService } from '@/server/board-access'
import { canvasService } from '@/server/canvas'
import { toPlaces } from '@/utils/canvas/layout'
import type {
  EditCardGroupParams,
  GroupCardsParams,
  JoinCardGroupParams,
  LeaveCardGroupParams,
  MergeCardGroupsParams,
} from '@/types'

const MAX_LABEL_LENGTH = 225

const cleanLabel = (label?: string) => label?.trim().slice(0, MAX_LABEL_LENGTH)

// The repository only touches what is on this board.
async function openBoard(boardId: string) {
  const userId = await getSessionUserIdOrCookie()
  const board = await boardAccessService.requireBoardAccess(boardId, userId)
  await canvasService.requireUnlocked(board)
  return board.id
}

// The next four resolve to nothing, having changed nothing, when somebody else
// got there first and the board no longer is as the person saw it.

export async function groupCards(params: GroupCardsParams) {
  const boardId = await openBoard(params.boardId)
  const label = cleanLabel(params.label)
  const { at } = toPlaces({ at: params.at })
  const places = toPlaces(params.places)
  return repository.groupCards({ ...params, boardId, label, at, places })
}

export async function joinCardGroup(params: JoinCardGroupParams) {
  const boardId = await openBoard(params.boardId)
  const places = toPlaces(params.places)
  return repository.joinCardGroup({ ...params, boardId, places })
}

export async function leaveCardGroup(params: LeaveCardGroupParams) {
  const boardId = await openBoard(params.boardId)
  const places = toPlaces(params.places)
  return repository.leaveCardGroup({ ...params, boardId, places })
}

export async function mergeCardGroups(params: MergeCardGroupsParams) {
  const boardId = await openBoard(params.boardId)
  const label = cleanLabel(params.label)
  return repository.mergeCardGroups({ ...params, boardId, label })
}

export async function editCardGroup(params: EditCardGroupParams) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardGroupAccess([params.cardGroupId], userId)

  return repository.editCardGroup({
    ...params,
    label: cleanLabel(params.label),
  })
}

/**
 * Has AI name a group, on boards that turned that on. Never replaces a name, not
 * even one given while the AI was thinking. Resolves to the name it gave, if any.
 */
export async function nameCardGroup(cardGroupId: string) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardGroupAccess([cardGroupId], userId)

  const group = await repository.getCardGroupById(cardGroupId)
  const isOn = group?.retroSession.settings?.aiCardGroupNamingEnabled
  if (!group || !isOn) return
  const contents = group.cards.map(card => card.content)
  if (!contents.some(text => nameAfterCard(text) === group.label)) return

  const label = await generateGroupLabel(contents)
  if (!label) return

  const isNamed = await repository.replaceCardGroupLabel(
    cardGroupId,
    group.label,
    label,
  )
  return isNamed ? label : undefined
}

export async function deleteCardGroupsByIds(groupIds: string[]) {
  const userId = await getSessionUserIdOrCookie()
  await boardAccessService.requireCardGroupAccess(groupIds, userId)

  return repository.deleteCardGroupsByIds(groupIds)
}

export async function deleteEmptyCardGroup(cardGroupId: string) {
  const group = await repository.getCardGroupById(cardGroupId)
  if (!group) throw new Error('Card group not found')
  if (group.cards.length === 0) return repository.deleteCardGroup(cardGroupId)
  if (group.cards.length > 1) throw new Error('Card group is not empty')
  return repository.deleteEmptyCardGroup(cardGroupId)
}

export async function cleanupSparseCardGroups(boardId: string) {
  const groups = await repository.getCardGroupsWithCardCount(boardId)

  const emptyGroupIds: string[] = []
  const singleCardGroupIds: string[] = []

  for (const group of groups) {
    if (group._count.cards === 0) emptyGroupIds.push(group.id)
    else if (group._count.cards === 1) singleCardGroupIds.push(group.id)
  }

  const promises: Promise<unknown>[] = []

  if (emptyGroupIds.length > 0) {
    promises.push(repository.deleteCardGroupsByIds(emptyGroupIds))
  }

  for (const groupId of singleCardGroupIds) {
    promises.push(deleteEmptyCardGroup(groupId))
  }

  await Promise.all(promises)
}
