import { useEffect, useRef } from 'react'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import type { RealtimeChannel } from 'ably'

/**
 * Nothing that happens between the page being loaded and this tab listening ever
 * reaches it. So the board is loaded once more from then on if that took as long
 * as someone needed on the sign-in screen, or if everyone may have switched to
 * the canvas or back: nothing else would bring this person along.
 */
export function useCheckOnArrival(
  channel: Pick<RealtimeChannel, 'whenState'>,
  reload: () => Promise<void>,
  hasWaited: boolean,
) {
  const { isCanvas, settings } = useBoardSettings()
  const isUncheckedRef = useRef(
    hasWaited || isCanvas || settings.canvas.enabled,
  )

  useEffect(() => {
    if (!isUncheckedRef.current) return
    isUncheckedRef.current = false
    void channel.whenState('attached').then(reload)
  }, [channel, reload])
}
