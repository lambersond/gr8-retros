import { useBoardSettingsState } from '../provider'
import { includesCanvas } from '@/utils/canvas/plan'

export function useBoardSettings() {
  const ctx = useBoardSettingsState()
  const { isCanvas, boardTier } = ctx.settings
  return {
    boardId: ctx.settings.retroSessionId,
    boardName: ctx.boardName,
    canClaimBoard: !ctx.settings.isPrivate && !ctx.settings.ownerId,
    isClaimed: !!ctx.settings.ownerId,
    id: ctx.settings.id,
    ownerId: ctx.settings.ownerId,
    boardTier,
    isCanvas,
    /** Its owner has no plan (any more): it can be seen, but not changed. */
    isCanvasLocked: isCanvas && !includesCanvas(boardTier),
    isAiSummaryEnabled: ctx.settings.isAiSummaryEnabled,
    settings: ctx.boardSettingsWithPermissions,
    invite: ctx.settings.invite,
    sidebarOpen: ctx.sidebarOpen,
    members: ctx.settings.members,
    user: ctx.user,
    userPermissions: ctx.userPermissions,
  }
}
