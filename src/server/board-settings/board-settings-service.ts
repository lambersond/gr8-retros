'use server'

import { userService } from '../user'
import * as repository from './board-settings-repository'
import { withImpliedSettings } from './utils'
import { MAX_BOARDS_PER_SUBSCRIPTION } from '@/constants'
import { BoardRole, PaymentTier } from '@/enums'
import { publishMessageToChannel } from '@/lib/ably'
import { ForbiddenError } from '@/lib/errors'
import { SETTINGS_ROLE_MAP, userHasPermission } from '@/lib/roles'
import { canvasService } from '@/server/canvas'

const TIER_ORDER: Record<PaymentTier, number> = {
  [PaymentTier.FREE]: 0,
  [PaymentTier.SUPPORTER]: 1,
  [PaymentTier.BELIEVER]: 2,
  [PaymentTier.CHAMPION]: 3,
}

const TIER_GATED_SETTINGS: Record<string, PaymentTier> = {
  isCanvasEnabled: PaymentTier.SUPPORTER,
  cardGroupingEnabled: PaymentTier.SUPPORTER,
  aiCardGroupNamingEnabled: PaymentTier.BELIEVER,
  isAiSummaryEnabled: PaymentTier.BELIEVER,
}

/** Only claiming or transferring a board makes someone its owner. */
const ASSIGNABLE_ROLES = new Set<BoardRole>([
  BoardRole.ADMIN,
  BoardRole.FACILITATOR,
  BoardRole.MEMBER,
  BoardRole.VIEWER,
])

/** Without an id, a change would be for every member of the board. */
const isOnePerson = (memberUserId: unknown) => typeof memberUserId === 'string'

/** The settings that a board whose owner has this plan can't turn on. */
const lockedSettings = (tier: PaymentTier) =>
  Object.keys(TIER_GATED_SETTINGS).filter(
    key => TIER_ORDER[tier] < TIER_ORDER[TIER_GATED_SETTINGS[key]],
  )

export async function updateSettingById(
  id: string,
  userId: string,
  patch: Record<keyof typeof SETTINGS_ROLE_MAP, any>,
) {
  const userBoardRole = await userService.getUserBoardRole(userId, id)
  const fullPatch = withImpliedSettings(patch)

  for (const key of Object.keys(fullPatch)) {
    const permissionKey = SETTINGS_ROLE_MAP[key]
    if (!userHasPermission(permissionKey, userBoardRole)) {
      return {
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'User does not have permission to update settings',
      }
    }
  }

  const turnedOn = Object.keys(TIER_GATED_SETTINGS).filter(
    key => key in fullPatch && fullPatch[key] !== false,
  )
  if (turnedOn.length > 0) {
    const locked = lockedSettings(await repository.findOwnerTier(id))
    if (turnedOn.some(key => locked.includes(key))) {
      return {
        error: 'PLAN_REQUIRED',
        message: "This setting is not part of the board's plan",
      }
    }
  }

  try {
    const newSettings = await repository.updateSettingById(
      id,
      userId,
      fullPatch,
    )
    // There would be no way back to the columns for people who are on it.
    if (fullPatch.isCanvasEnabled === false && newSettings.isCanvas) {
      await canvasService.endCanvas(newSettings.retroSessionId)
    }
    return newSettings
  } catch {
    return {
      error: 'UPDATE_FAILED',
      message: 'Failed to update board settings',
    }
  }
}

export async function claimBoardSettings(settingsId: string, userId: string) {
  const user = await userService.getUserById(userId)
  if (!user) {
    throw new Error('User not found')
  }

  const ownedBoardsCount = user.boards.filter(
    board => board.role === BoardRole.OWNER,
  ).length

  if (ownedBoardsCount >= MAX_BOARDS_PER_SUBSCRIPTION[user.paymentTier]) {
    return {
      error: 'BOARD_LIMIT_REACHED',
      message: 'You have reached the limit of private boards for your plan.',
    }
  }
  const settings = await repository.claimBoardSettings(settingsId, userId)
  return { ...settings, boardTier: user.paymentTier }
}

export async function updateBoardMemberRole(
  settingsId: string,
  memberUserId: string,
  newRole: BoardRole,
  userId: string,
) {
  await userCanManageBoardUsers(userId, settingsId)
  if (!isOnePerson(memberUserId) || !ASSIGNABLE_ROLES.has(newRole)) {
    throw new ForbiddenError()
  }
  const { count } = await repository.updateBoardMemberRole(
    settingsId,
    memberUserId,
    newRole,
  )
  if (count === 0) throw new ForbiddenError()
  await publishMessageToChannel(await repository.getBoardId(settingsId), {
    name: 'members-updated',
    data: {
      type: 'UPDATE_MEMBER_ROLE',
      payload: {
        userId: memberUserId,
        newRole,
      },
    },
  })
  return { userId: memberUserId, role: newRole }
}

export async function removeBoardMember(
  settingsId: string,
  memberUserId: string,
  userId: string,
) {
  await userCanManageBoardUsers(userId, settingsId)
  if (!isOnePerson(memberUserId)) throw new ForbiddenError()
  const { count } = await repository.removeBoardMember(settingsId, memberUserId)
  if (count === 0) throw new ForbiddenError()
  await publishMessageToChannel(await repository.getBoardId(settingsId), {
    name: 'members-updated',
    data: {
      type: 'MEMBER_REMOVED',
      payload: {
        userId: memberUserId,
      },
    },
  })
}

async function userCanManageBoardUsers(userId: string, settingsId: string) {
  const hasPermission = await userService.checkUserHasPermissionOnBoard(
    userId,
    settingsId,
    'private.manageUsers',
  )

  if (!hasPermission) {
    throw new Error('User does not have permission to manage board users')
  }

  return hasPermission
}

export async function deleteSettingById(settingsId: string, userId: string) {
  const boardRole = await userService.getUserBoardRole(userId, settingsId)

  if (boardRole !== BoardRole.OWNER) {
    return {
      error: 'INSUFFICIENT_PERMISSIONS',
      message: 'Only board owners can delete the board',
    }
  }
  try {
    const retroSessionId = await repository.deleteBoardBySettingsId(settingsId)

    if (!retroSessionId) {
      return { error: 'NOT_FOUND', message: 'Board not found' }
    }

    await publishMessageToChannel(retroSessionId, {
      name: 'members-updated',
      data: { type: 'BOARD_DELETED', payload: { deletedBy: userId } },
    })

    return { success: true }
  } catch (error) {
    console.error('Failed to delete board', error)
    return {
      error: 'DELETE_FAILED',
      message: 'Failed to delete the board',
    }
  }
}

export async function addBoardMember(
  settingsId: string,
  newMemberId: string,
  userId: string,
) {
  await userCanManageBoardUsers(userId, settingsId)
  const newMember = await repository.addBoardMember(settingsId, newMemberId)
  await publishMessageToChannel(newMember.settings.retroSessionId, {
    name: 'members-updated',
    data: {
      type: 'NEW_MEMBER_ADDED',
      payload: {
        user: newMember.user,
        permissionMask: Number(newMember.permissionMask),
        role: newMember.role,
      },
    },
  })
  return newMember
}

export async function resetBoardSettings(settingsId: string, userId: string) {
  const callerRole = await userService.getUserBoardRole(userId, settingsId)
  if (callerRole !== BoardRole.OWNER) {
    return {
      error: 'INSUFFICIENT_PERMISSIONS',
      message: 'Only the board owner can reset settings',
    }
  }

  try {
    const result = await repository.resetBoardSettings(settingsId, userId)
    // Everyone may have been on the canvas, which is turned off now.
    await publishMessageToChannel(result.settings.retroSessionId, {
      data: { type: 'BOARD_CHANGED' },
    })
    return {
      settings: {
        ...result.settings,
        members: result.settings.members.map(m => ({
          ...m,
          permissionMask: Number(m.permissionMask),
        })),
      },
      columns: result.columns,
    }
  } catch {
    return {
      error: 'RESET_FAILED',
      message: 'Failed to reset board settings',
    }
  }
}

export async function transferBoardOwnership(
  settingsId: string,
  newOwnerId: string,
  userId: string,
) {
  // Only the current owner can transfer
  const callerRole = await userService.getUserBoardRole(userId, settingsId)
  if (callerRole !== BoardRole.OWNER) {
    return {
      error: 'INSUFFICIENT_PERMISSIONS',
      message: 'Only the board owner can transfer ownership',
    }
  }

  // Target must be an ADMIN on this board
  const targetRole = await userService.getUserBoardRole(newOwnerId, settingsId)
  if (targetRole !== BoardRole.ADMIN) {
    return {
      error: 'INVALID_TARGET',
      message: 'Board can only be transferred to an admin',
    }
  }

  // Determine which settings to disable based on new owner's tier
  const newOwner = await userService.getUserById(newOwnerId)
  if (!newOwner) {
    return { error: 'USER_NOT_FOUND', message: 'New owner not found' }
  }

  const newTier = newOwner.paymentTier
  const settingsPatch: Record<string, boolean> = Object.fromEntries(
    lockedSettings(newTier).map(key => [key, false]),
  )

  try {
    const result = await repository.transferBoardOwnership(
      settingsId,
      userId,
      newOwnerId,
      settingsPatch,
    )

    await publishMessageToChannel(result.retroSessionId, {
      name: 'members-updated',
      data: {
        type: 'TRANSFER_BOARD',
        payload: {
          previousOwnerId: userId,
          newOwnerId,
          newOwnerTier: newTier,
          settingsPatch,
        },
      },
    })
    if (settingsPatch.isCanvasEnabled === false && result.isCanvas) {
      await canvasService.endCanvas(result.retroSessionId)
    }

    return {
      success: true,
      deactivateFacilitatorMode:
        settingsPatch.isFacilitatorModeEnabled === false,
    }
  } catch {
    return {
      error: 'TRANSFER_FAILED',
      message: 'Failed to transfer board ownership',
    }
  }
}
