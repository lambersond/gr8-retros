import {
  ArrowBigUp,
  Clock,
  EyeOff,
  MessageSquare,
  MessageSquareWarning,
  Move,
  Music,
  Presentation,
  Sparkles,
  StickyNote,
  UserLock,
  Vote,
  Waypoints,
} from 'lucide-react'
import { BASE_SETTINGS } from './constants'
import {
  type BoardPermissions,
  type DynamcicPermissionKey,
  hasMinimumDynamicPermissionRoles,
  hasMinimumRole,
  type PermissionKey,
  userHasPermission,
} from '@/lib/roles'
import type { BoardSettingsWithPermissions, RolePermissions } from './types'
import type { BoardRole } from '@/enums'
import type { BoardSettings } from '@/types'

const getBaseSettings = (): BoardSettingsWithPermissions => {
  const baseSettings = structuredClone(BASE_SETTINGS) as any

  baseSettings.private.icon = UserLock
  baseSettings.cardAuthoring.icon = EyeOff
  baseSettings.comments.icon = MessageSquare
  baseSettings.music.icon = Music
  baseSettings.timer.icon = Clock
  baseSettings.upvoting.icon = ArrowBigUp
  baseSettings.actionItems.icon = MessageSquareWarning
  baseSettings.voting.icon = Vote
  baseSettings.dragAndDrop.icon = Move
  baseSettings.facilitatorMode.icon = Presentation
  baseSettings.guidedMode.icon = Waypoints
  baseSettings.canvas.icon = StickyNote
  baseSettings.aiSummary.icon = Sparkles

  return baseSettings
}

function getSettingsWithPermissions(
  settings: BoardSettings,
  userRole: BoardRole,
) {
  const baseSettings = getBaseSettings()

  // Private Settings
  baseSettings.private.enabled = settings.isPrivate
  baseSettings.private.canEdit = userHasPermission('private', userRole)
  baseSettings.private.subsettings.openAccess.enabled =
    settings.privateOpenAccess
  baseSettings.private.subsettings.openAccess.canEdit = userHasPermission(
    'private.openAccess',
    userRole,
  )
  baseSettings.private.subsettings.directGuestAccess.enabled =
    settings.privateDirectGuestAccess
  baseSettings.private.subsettings.directGuestAccess.canEdit =
    userHasPermission('private.directGuestAccess', userRole)
  baseSettings.private.subsettings.cardRetention.canEdit = userHasPermission(
    'private.retention.cards',
    userRole,
  )
  baseSettings.private.subsettings.cardRetention.value =
    settings.privateCardRetention

  // Card Authoring Settings
  baseSettings.cardAuthoring.enabled = settings.isCardAuthoringEnabled
  baseSettings.cardAuthoring.canEdit = userHasPermission(
    'cardAuthoring',
    userRole,
  )

  // Comments Settings
  baseSettings.comments.enabled = settings.isCommentsEnabled
  baseSettings.comments.canEdit = userHasPermission('comments', userRole)
  baseSettings.comments.subsettings.anytime.enabled = settings.commentsAnytime
  baseSettings.comments.subsettings.anytime.canEdit = userHasPermission(
    'comments.anytime',
    userRole,
  )
  baseSettings.comments.subsettings.restricted.enabled =
    settings.commentsRestricted
  baseSettings.comments.subsettings.restricted.canEdit = userHasPermission(
    'comments.restricted',
    userRole,
  )

  // Music Settings
  baseSettings.music.enabled = settings.isMusicEnabled
  baseSettings.music.canEdit = userHasPermission('music', userRole)
  baseSettings.music.subsettings.anytime.enabled = settings.musicAnytime
  baseSettings.music.subsettings.anytime.canEdit = userHasPermission(
    'music.anytime',
    userRole,
  )
  baseSettings.music.subsettings.restricted.enabled = settings.musicRestricted
  baseSettings.music.subsettings.restricted.canEdit = userHasPermission(
    'music.restricted',
    userRole,
  )

  // Timer Settings
  baseSettings.timer.enabled = settings.isTimerEnabled
  baseSettings.timer.canEdit = userHasPermission('timer', userRole)
  baseSettings.timer.subsettings.restricted.enabled = settings.timerRestricted
  baseSettings.timer.subsettings.restricted.canEdit = userHasPermission(
    'timer.restricted',
    userRole,
  )
  baseSettings.timer.subsettings.defaultDuration.value = settings.timerDefault
  baseSettings.timer.subsettings.defaultDuration.canEdit = userHasPermission(
    'timer.default',
    userRole,
  )

  // Action Items Settings
  baseSettings.actionItems.enabled = settings.isActionItemsEnabled
  baseSettings.actionItems.canEdit = userHasPermission('actionItems', userRole)
  baseSettings.actionItems.subsettings.anytime.enabled =
    settings.actionItemsAnytime
  baseSettings.actionItems.subsettings.anytime.canEdit = userHasPermission(
    'actionItems.anytime',
    userRole,
  )
  baseSettings.actionItems.subsettings.restricted.enabled =
    settings.actionItemsRestricted
  baseSettings.actionItems.subsettings.restricted.canEdit = userHasPermission(
    'actionItems.restricted',
    userRole,
  )

  // Upvoting Settings
  baseSettings.upvoting.enabled = settings.isUpvotingEnabled
  baseSettings.upvoting.canEdit = userHasPermission('upvoting', userRole)
  baseSettings.upvoting.subsettings.anytime.enabled = settings.upvoteAnytime
  baseSettings.upvoting.subsettings.anytime.canEdit = userHasPermission(
    'upvoting.anytime',
    userRole,
  )
  baseSettings.upvoting.subsettings.limit.value = settings.upvoteLimit
  baseSettings.upvoting.subsettings.limit.canEdit = userHasPermission(
    'upvoting.limit',
    userRole,
  )
  baseSettings.upvoting.subsettings.restricted.enabled =
    settings.upvoteRestricted
  baseSettings.upvoting.subsettings.restricted.canEdit = userHasPermission(
    'upvoting.restricted',
    userRole,
  )

  // Voting Settings
  baseSettings.voting.enabled = settings.isVotingEnabled
  baseSettings.voting.canEdit = userHasPermission('voting', userRole)
  baseSettings.voting.subsettings.votingMode.choice = settings.votingMode
  baseSettings.voting.subsettings.votingMode.canEdit = userHasPermission(
    'voting.mode',
    userRole,
  )
  baseSettings.voting.subsettings.limit.value = settings.votingLimit
  baseSettings.voting.subsettings.limit.canEdit = userHasPermission(
    'voting.limit',
    userRole,
  )
  baseSettings.voting.subsettings.restricted.enabled = settings.votingRestricted
  baseSettings.voting.subsettings.restricted.canEdit = userHasPermission(
    'voting.restricted',
    userRole,
  )

  // Facilitator Mode Settings
  baseSettings.facilitatorMode.enabled = settings.isFacilitatorModeEnabled
  baseSettings.facilitatorMode.canEdit = userHasPermission(
    'facilitatorMode',
    userRole,
  )
  baseSettings.facilitatorMode.subsettings.facilitateSession.enabled =
    settings.isFacilitateSessionEnabled
  baseSettings.facilitatorMode.subsettings.facilitateSession.canEdit =
    userHasPermission('facilitatorMode.facilitateSession', userRole)

  // Guided Mode Settings
  baseSettings.guidedMode.enabled = settings.isGuidedModeEnabled
  baseSettings.guidedMode.canEdit = userHasPermission('guidedMode', userRole)

  // Board Canvas Settings
  baseSettings.canvas.enabled = settings.isCanvasEnabled
  baseSettings.canvas.canEdit = userHasPermission('canvas', userRole)
  baseSettings.canvas.subsettings.anonymous.enabled = settings.canvasAnonymous
  baseSettings.canvas.subsettings.anonymous.canEdit = userHasPermission(
    'canvas.anonymous',
    userRole,
  )

  // AI Summary Settings
  baseSettings.aiSummary.enabled = settings.isAiSummaryEnabled
  baseSettings.aiSummary.canEdit = userHasPermission('aiSummary', userRole)

  // Drag and Drop Settings
  baseSettings.dragAndDrop.enabled = settings.isDragAndDropEnabled
  baseSettings.dragAndDrop.canEdit = userHasPermission('dragAndDrop', userRole)
  baseSettings.dragAndDrop.subsettings.grouping.enabled =
    settings.cardGroupingEnabled
  baseSettings.dragAndDrop.subsettings.grouping.canEdit = userHasPermission(
    'dragAndDrop.grouping',
    userRole,
  )
  baseSettings.dragAndDrop.subsettings.aiNaming.enabled =
    settings.aiCardGroupNamingEnabled
  baseSettings.dragAndDrop.subsettings.aiNaming.canEdit = userHasPermission(
    'dragAndDrop.grouping.aiNaming',
    userRole,
  )

  return baseSettings
}

function getUserBoardPermissions(
  userRole: BoardRole,
  settings: BoardSettings,
): BoardPermissions {
  return {
    ...getStaticBoardPermissions(userRole),
    ...getDynamicBoardPermissions(userRole, settings),
  }
}

function getStaticBoardPermissions(userRole: BoardRole) {
  return {
    private: userHasPermission('private', userRole),
    'private.openAccess': userHasPermission('private.openAccess', userRole),
    'private.directGuestAccess': userHasPermission(
      'private.directGuestAccess',
      userRole,
    ),
    cardAuthoring: userHasPermission('cardAuthoring', userRole),
    'private.createLink': userHasPermission('private.createLink', userRole),
    'private.copyLink': userHasPermission('private.copyLink', userRole),
    'private.revokeLink': userHasPermission('private.revokeLink', userRole),
    'private.manageUsers': userHasPermission('private.manageUsers', userRole),
    'private.manageRequests': userHasPermission(
      'private.manageRequests',
      userRole,
    ),
    'private.retention.cards': userHasPermission(
      'private.retention.cards',
      userRole,
    ),
    comments: userHasPermission('comments', userRole),
    'comments.anytime': userHasPermission('comments.anytime', userRole),
    'comments.restricted': userHasPermission('comments.restricted', userRole),
    music: userHasPermission('music', userRole),
    'music.anytime': userHasPermission('music.anytime', userRole),
    'music.restricted': userHasPermission('music.restricted', userRole),
    timer: userHasPermission('timer', userRole),
    'timer.restricted': userHasPermission('timer.restricted', userRole),
    'timer.default': userHasPermission('timer.default', userRole),
    actionItems: userHasPermission('actionItems', userRole),
    'actionItems.anytime': userHasPermission('actionItems.anytime', userRole),
    'actionItems.restricted': userHasPermission(
      'actionItems.restricted',
      userRole,
    ),
    upvoting: userHasPermission('upvoting', userRole),
    'upvoting.anytime': userHasPermission('upvoting.anytime', userRole),
    'upvoting.limit': userHasPermission('upvoting.limit', userRole),
    'upvoting.restricted': userHasPermission('upvoting.restricted', userRole),
    voting: userHasPermission('voting', userRole),
    'voting.mode': userHasPermission('voting.mode', userRole),
    'voting.limit': userHasPermission('voting.limit', userRole),
    'voting.restricted': userHasPermission('voting.restricted', userRole),
    dragAndDrop: userHasPermission('dragAndDrop', userRole),
    'dragAndDrop.grouping': userHasPermission('dragAndDrop.grouping', userRole),
    'dragAndDrop.grouping.aiNaming': userHasPermission(
      'dragAndDrop.grouping.aiNaming',
      userRole,
    ),
    facilitatorMode: userHasPermission('facilitatorMode', userRole),
    'facilitatorMode.facilitateSession': userHasPermission(
      'facilitatorMode.facilitateSession',
      userRole,
    ),
    guidedMode: userHasPermission('guidedMode', userRole),
    canvas: userHasPermission('canvas', userRole),
    'canvas.anonymous': userHasPermission('canvas.anonymous', userRole),
    aiSummary: userHasPermission('aiSummary', userRole),
  } satisfies Record<PermissionKey, boolean>
}

function getDynamicBoardPermissions(
  userRole: BoardRole,
  settings: BoardSettings,
) {
  return {
    'music.restricted.canControl': hasMinimumDynamicPermissionRoles(
      +settings.musicRestricted,
      'music.restricted.canControl',
      userRole,
    ),
    'timer.restricted.canControl': hasMinimumDynamicPermissionRoles(
      +settings.timerRestricted,
      'timer.restricted.canControl',
      userRole,
    ),
    'upvoting.restricted.canUpvote': hasMinimumDynamicPermissionRoles(
      +settings.upvoteRestricted,
      'upvoting.restricted.canUpvote',
      userRole,
    ),
    'actionItems.restricted.canManage': hasMinimumDynamicPermissionRoles(
      +settings.actionItemsRestricted,
      'actionItems.restricted.canManage',
      userRole,
    ),
    'actionItems.restricted.canAdd': hasMinimumDynamicPermissionRoles(
      +settings.actionItemsRestricted,
      'actionItems.restricted.canAdd',
      userRole,
    ),
    'comments.restricted.canComment': hasMinimumDynamicPermissionRoles(
      +settings.commentsRestricted,
      'comments.restricted.canComment',
      userRole,
    ),
    'voting.restricted.canVote': hasMinimumDynamicPermissionRoles(
      +settings.votingRestricted,
      'voting.restricted.canVote',
      userRole,
    ),
  } satisfies Record<DynamcicPermissionKey, boolean>
}

function getUserLevels(userRole: BoardRole) {
  return {
    hasOwner: hasMinimumRole('OWNER', userRole),
    hasAdmin: hasMinimumRole('ADMIN', userRole),
    hasFacilitator: hasMinimumRole('FACILITATOR', userRole),
    hasMember: hasMinimumRole('MEMBER', userRole),
    hasViewer: hasMinimumRole('VIEWER', userRole),
  }
}

/** For someone who is not on the member list, what a viewer may do. */
export function getRolePermissions(
  settings: BoardSettings,
  userRole: BoardRole = 'VIEWER',
): RolePermissions {
  return {
    boardSettingsWithPermissions: getSettingsWithPermissions(
      settings,
      userRole,
    ),
    userRole,
    userPermissions: getUserBoardPermissions(userRole, settings),
    user: getUserLevels(userRole),
  }
}

/**
 * Whether facilitated sessions can run outside guided mode: Facilitator Mode
 * is on and so is its Facilitate Session sub-setting. Gates every way into a
 * session (the Facilitate Session button, Start Discussions, and starting one
 * when a vote closes).
 */
export function isFacilitateSessionAvailable(
  settings: Pick<BoardSettingsWithPermissions, 'facilitatorMode'>,
): boolean {
  return (
    settings.facilitatorMode.enabled &&
    settings.facilitatorMode.subsettings.facilitateSession.enabled
  )
}
