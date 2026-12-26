import {
  BoardSettingsMessageType,
  useBoardPermissions,
  useBoardSettings,
  useBoardSettingsDispatch,
} from '@/providers/retro-board/board-settings'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { saveJson } from '@/utils/save-json'

/** Undefined for those who can't change it: a stray click would for everyone. */
export function useRenameQuadrant(quadrant: number) {
  const { boardId, quadChart } = useBoardSettings()
  const { user } = useBoardPermissions()
  const dispatch = useBoardSettingsDispatch()
  if (!user.hasFacilitator) return

  return async (name: string) => {
    const saved = await saveJson(canvasUrl(boardId, 'quad-chart'), 'PATCH', {
      template: quadChart?.template,
      quadrant,
      name,
    })
    // Or the old name would be back until everyone is told.
    dispatch({
      type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
      payload: { quadChart: saved.quadChart },
    })
  }
}
