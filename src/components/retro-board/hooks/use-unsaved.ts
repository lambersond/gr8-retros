import { useEffect } from 'react'
import { ABLY_RECONNECTED_EVENT, askBeforeLeaving } from '@/providers/ably'

/** For what someone typed that isn't saved yet, so it isn't lost easily. */
export function useUnsaved({
  hasUnsaved,
  hasFailed,
  retry,
}: {
  hasUnsaved: boolean
  hasFailed: boolean
  retry: () => void
}) {
  // Once more on its own when the connection is back, and on leaving the board.
  useEffect(() => {
    if (!hasFailed) return
    globalThis.addEventListener(ABLY_RECONNECTED_EVENT, retry)
    return () => {
      globalThis.removeEventListener(ABLY_RECONNECTED_EVENT, retry)
      retry()
    }
  }, [hasFailed, retry])

  // Leaving the page for good would lose it. The browser asks first.
  useEffect(() => {
    if (hasUnsaved) return askBeforeLeaving()
  }, [hasUnsaved])
}
