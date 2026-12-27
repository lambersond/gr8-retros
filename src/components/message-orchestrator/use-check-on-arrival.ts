import { useEffect, useRef } from 'react'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import type { RealtimeChannel } from 'ably'

/**
 * Nothing that happens between the page being loaded and this tab listening ever
 * reaches it. So the board is loaded once more from then on if that was long: they
 * were on the sign-in screen first, or came back with the browser's buttons. Also
 * if everyone may have switched to the canvas or back: nothing else would bring
 * this person along.
 */
export function useCheckOnArrival(
  channel: Pick<RealtimeChannel, 'whenState'>,
  reload: () => Promise<void>,
  mayBeOld: boolean,
) {
  const { isCanvas, settings } = useBoardSettings()
  const isUncheckedRef = useRef(mayBeOld || isCanvas || settings.canvas.enabled)

  useEffect(() => {
    if (!isUncheckedRef.current) return
    isUncheckedRef.current = false
    void channel.whenState('attached').then(reload)
  }, [channel, reload])
}
