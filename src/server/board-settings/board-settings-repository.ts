/* eslint-disable camelcase */
'use server'

import { Prisma } from '@prisma/client'
import prisma from '@/clients/prisma'
import { BoardRole, PaymentTier } from '@/enums'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import { buildDefaultColumnData, buildNotesColumn } from '@/utils/column-utils'

export async function updateSettingById(
  settingId: string,
  userId: string,
  patch: Record<string, any>,
) {
  return prisma.boardSettings.update({
    where: {
      id: settingId,
      members: {
        some: {
          userId,
        },
      },
    },
    data: patch,
  })
}

export async function findOwnerTier(settingsId: string) {
  const owner = await prisma.boardMember.findFirst({
    where: { role: BoardRole.OWNER, settingsId },
    select: { user: { select: { paymentTier: true } } },
  })
  return owner?.user.paymentTier ?? PaymentTier.FREE
}

export async function claimBoardSettings(settingsId: string, userId: string) {
  return prisma.boardSettings.update({
    where: {
      id: settingsId,
      // eslint-disable-next-line unicorn/no-null
      ownerId: null,
    },
    data: {
      ownerId: userId,
      members: {
        upsert: {
          where: {
            userId_settingsId: {
              userId,
              settingsId,
            },
          },
          create: {
            userId,
            role: 'OWNER',
          },
          update: {
            role: 'OWNER',
          },
        },
      },
    },
    include: {
      members: {
        where: {
          role: 'OWNER',
        },
        select: {
          role: true,
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  })
}

// Part of the change itself, so that it also holds while a board is handed over.
const unlessOwner = (settingsId: string, userId: string) => ({
  settingsId,
  userId,
  role: { not: BoardRole.OWNER },
})

export async function updateBoardMemberRole(
  settingsId: string,
  userId: string,
  newRole: BoardRole,
) {
  return prisma.boardMember.updateMany({
    where: unlessOwner(settingsId, userId),
    data: { role: newRole },
  })
}

export async function removeBoardMember(settingsId: string, userId: string) {
  return prisma.boardMember.deleteMany({
    where: unlessOwner(settingsId, userId),
  })
}

export async function getBoardId(settingsId: string) {
  const { retroSessionId } = await prisma.boardSettings.findUniqueOrThrow({
    where: { id: settingsId },
    select: { retroSessionId: true },
  })
  return retroSessionId
}

// Deleting only the BoardSettings row leaves the RetroSession and its cards
// behind, and getOrCreateBoardById's upsert then re-creates the settings on the
// next visit (or <Link> prefetch) of /retro/{id} — the board comes back. Delete
// the RetroSession instead: it cascades to settings (and from there to members,
// columns, invite and access requests) as well as to cards and card groups.
export async function deleteBoardBySettingsId(settingsId: string) {
  const settings = await prisma.boardSettings.findUnique({
    where: { id: settingsId },
    select: { retroSessionId: true },
  })

  if (!settings) return

  await prisma.retroSession.delete({
    where: { id: settings.retroSessionId },
  })

  return settings.retroSessionId
}

export async function transferBoardOwnership(
  settingsId: string,
  previousOwnerId: string,
  newOwnerId: string,
  settingsPatch: Record<string, any>,
) {
  return prisma.$transaction(async tx => {
    // Demote previous owner to ADMIN
    await tx.boardMember.update({
      where: {
        userId_settingsId: { userId: previousOwnerId, settingsId },
      },
      data: { role: BoardRole.ADMIN },
    })

    // Promote new owner to OWNER
    await tx.boardMember.update({
      where: {
        userId_settingsId: { userId: newOwnerId, settingsId },
      },
      data: { role: BoardRole.OWNER },
    })

    // Update ownerId and disable tier-gated settings
    const updatedSettings = await tx.boardSettings.update({
      where: { id: settingsId },
      data: {
        ownerId: newOwnerId,
        ...settingsPatch,
      },
      select: {
        retroSessionId: true,
        isCanvas: true,
        isFacilitatorModeEnabled: true,
        cardGroupingEnabled: true,
        aiCardGroupNamingEnabled: true,
        isAiSummaryEnabled: true,
        ownerId: true,
      },
    })

    return updatedSettings
  })
}

export async function resetBoardSettings(settingsId: string, ownerId: string) {
  const defaultColumns = buildDefaultColumnData()

  return prisma.$transaction(async tx => {
    // 1. Reset all settings to defaults
    const { retroSessionId } = await tx.boardSettings.update({
      where: { id: settingsId },
      data: {
        isPrivate: false,
        privateOpenAccess: false,
        privateDirectGuestAccess: false,
        privateCardRetention: 7,
        isCommentsEnabled: true,
        commentsAnytime: true,
        commentsRestricted: false,
        isMusicEnabled: true,
        musicAnytime: true,
        musicRestricted: false,
        isTimerEnabled: true,
        timerDefault: 300,
        timerRestricted: false,
        isUpvotingEnabled: true,
        upvoteAnytime: true,
        upvoteLimit: -1,
        upvoteRestricted: false,
        isActionItemsEnabled: true,
        actionItemsAnytime: true,
        actionItemsRestricted: false,
        isCardAuthoringEnabled: true,
        isVotingEnabled: false,
        votingMode: 'MULTI',
        votingLimit: 3,
        votingRestricted: false,
        isDragAndDropEnabled: true,
        cardGroupingEnabled: false,
        aiCardGroupNamingEnabled: false,
        isFacilitatorModeEnabled: false,
        isFacilitateSessionEnabled: true,
        isGuidedModeEnabled: true,
        isCanvasEnabled: false,
        canvasAnonymous: false,
        isCanvas: false,
        quadChart: Prisma.DbNull,
        isAiSummaryEnabled: false,
      },
    })

    // 2. Replace columns with standard defaults, and one for the notes that were
    // made on the canvas, if there are any.
    const inNotes = { where: { retroSessionId, column: NOTES_COLUMN } }
    const notes = await tx.card.count(inNotes)
    const groups = await tx.cardGroup.count(inNotes)
    const columnsToMake =
      notes + groups > 0
        ? [buildNotesColumn(), ...defaultColumns]
        : defaultColumns
    await tx.boardColumn.deleteMany({
      where: { boardSettingsId: settingsId },
    })
    await tx.boardColumn.createMany({
      data: columnsToMake.map(col => ({
        boardSettingsId: settingsId,
        ...col,
      })),
    })

    // 3. Delete invite links
    await tx.boardInvite.deleteMany({ where: { boardSettingsId: settingsId } })

    // 4. Reset all non-owner members to MEMBER
    await tx.boardMember.updateMany({
      where: {
        settingsId,
        userId: { not: ownerId },
      },
      data: { role: BoardRole.MEMBER },
    })

    // Fetch the full updated state for the response
    const [settings, columns] = await Promise.all([
      tx.boardSettings.findUniqueOrThrow({
        where: { id: settingsId },
        include: {
          members: {
            select: {
              permissionMask: true,
              role: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  image: true,
                  paymentTier: true,
                },
              },
            },
          },
        },
      }),
      tx.boardColumn.findMany({
        where: { boardSettingsId: settingsId },
        orderBy: { index: 'asc' },
      }),
    ])

    return { settings, columns }
  })
}

export async function addBoardMember(settingsId: string, newMemberId: string) {
  return prisma.boardMember.create({
    data: {
      userId: newMemberId,
      settingsId,
    },
    select: {
      userId: true,
      role: true,
      permissionMask: true,
      user: {
        select: { id: true, name: true },
      },
      settings: {
        select: { retroSessionId: true },
      },
    },
  })
}
