import { useCallback } from 'react'
import { noop } from 'lodash'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { useBoardControlsActions } from '@/providers/retro-board/controls'
import { guidedRetroUrl, includesGuidedRetros } from '@/utils/guided-retros'
import type { GuidedStartResult } from './types'
import type { GuidedRetroStatus } from '@/server/guided-retro/types'

/**
 * Starts a guided retro for everyone on the board, and has the server record
 * it. A free board waits for that, as it may have none left.
 */
export function useStartGuidedRetro() {
  const { boardId, boardTier } = useBoardSettings()
  const startGuidedRetro = useBoardControlsActions(a => a.startGuidedRetro)

  return useCallback(async (): Promise<GuidedStartResult> => {
    const recording = fetch(guidedRetroUrl(boardId), { method: 'POST' })
    try {
      if (includesGuidedRetros(boardTier)) {
        recording.catch(noop)
      } else {
        const response = await recording
        const { access }: Partial<GuidedRetroStatus> = await response.json()
        if (access === 'used-up') return access
        if (!response.ok) return 'failed'
      }

      await startGuidedRetro()
      return 'started'
    } catch {
      // Trying again is free: the server only counts the first on a board.
      return 'failed'
    }
  }, [boardId, boardTier, startGuidedRetro])
}
