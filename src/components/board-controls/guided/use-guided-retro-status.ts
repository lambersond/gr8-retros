import { useEffect, useState } from 'react'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { guidedRetroUrl, includesGuidedRetros } from '@/utils/guided-retros'
import type { GuidedRetroStatus } from '@/server/guided-retro/types'

/**
 * What starting a guided retro here would take. Undefined on a paid board,
 * where there is nothing to count, and until it has loaded.
 */
export function useGuidedRetroStatus() {
  const { boardId, boardTier } = useBoardSettings()
  const [status, setStatus] = useState<GuidedRetroStatus>()

  useEffect(() => {
    if (includesGuidedRetros(boardTier)) return
    let isCurrent = true

    fetch(guidedRetroUrl(boardId))
      .then(response => (response.ok ? response.json() : undefined))
      .then(data => {
        if (isCurrent) setStatus(data)
      })
      // Only the hint is missing then; the server still checks the start.
      .catch(() => {})

    return () => {
      isCurrent = false
    }
  }, [boardId, boardTier])

  return status
}
