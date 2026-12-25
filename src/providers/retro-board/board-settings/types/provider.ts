import type { BoardSettingsWithPermissions } from './settings'
import type { BoardRole } from '@/enums'
import type { BoardPermissions } from '@/lib/roles'
import type { BoardSettings } from '@/types'

export type BoardSettingsReducerState = {
  boardName: string
  sidebarOpen: boolean
  settings: BoardSettings
}

/** What follows from someone's role on the board and from its settings. */
export type RolePermissions = {
  boardSettingsWithPermissions: BoardSettingsWithPermissions
  userRole: BoardRole
  user: {
    hasOwner: boolean
    hasAdmin: boolean
    hasFacilitator: boolean
    hasMember: boolean
    hasViewer: boolean
  }
  userPermissions: BoardPermissions
}

export type BoardSettingsState = BoardSettingsReducerState & RolePermissions
