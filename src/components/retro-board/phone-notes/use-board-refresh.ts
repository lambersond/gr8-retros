import { useEffect } from 'react'
import { useChannel } from 'ably/react'
import { useRouter } from 'next/navigation'
import { ABLY_RECONNECTED_EVENT } from '@/providers/ably'

/**
 * Loads the page again, keeping what was typed, once the canvas has become
 * columns. Also after this phone was offline, as it may have missed that. It
 * only listens: whoever has the board open on a laptop too isn't counted twice.
 */
export function useBoardRefresh(boardId: string) {
  const { refresh } = useRouter()

  useChannel({ channelName: boardId }, ({ data }) => {
    if (data?.type === 'BOARD_CHANGED') refresh()
  })

  useEffect(() => {
    globalThis.addEventListener(ABLY_RECONNECTED_EVENT, refresh)
    return () => globalThis.removeEventListener(ABLY_RECONNECTED_EVENT, refresh)
  }, [refresh])
}
