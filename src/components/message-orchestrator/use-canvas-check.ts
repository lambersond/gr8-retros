import { useEffect, useRef } from 'react'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import type { RealtimeChannel } from 'ably'

/**
 * A canvas may have become columns after the page was loaded and before this tab
 * was listening, which can take as long as someone is on the sign-in screen. So
 * the board is loaded once more from then on.
 */
export function useCanvasCheck(
  channel: Pick<RealtimeChannel, 'whenState'>,
  reload: () => Promise<void>,
) {
  const { isCanvas } = useBoardSettings()
  const isUncheckedRef = useRef(isCanvas)

  useEffect(() => {
    if (!isUncheckedRef.current) return
    isUncheckedRef.current = false
    void channel.whenState('attached').then(reload)
  }, [channel, reload])
}
