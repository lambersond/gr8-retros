import { useEffect, useRef } from 'react'
import type { RealtimeChannel } from 'ably'

/**
 * Nothing that happens between the page being loaded and this tab listening ever
 * reaches it. So the board is loaded once more from then on.
 */
export function useCheckOnArrival(
  channel: Pick<RealtimeChannel, 'whenState'>,
  reload: () => Promise<void>,
) {
  const hasCheckedRef = useRef(false)

  useEffect(() => {
    if (hasCheckedRef.current) return
    hasCheckedRef.current = true
    void channel.whenState('attached').then(reload)
  }, [channel, reload])
}
