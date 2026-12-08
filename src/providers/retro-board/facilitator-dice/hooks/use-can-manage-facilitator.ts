import {
  useBoardPermissions,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'

/** Who can start, restart and end a roll (and choose a facilitator). */
export function useCanManageFacilitator(): boolean {
  const { isClaimed } = useBoardSettings()
  const { user } = useBoardPermissions()
  return !isClaimed || user.hasFacilitator
}
