import { useEffect, useRef } from 'react'
import { useBoardSettings } from '@/providers/retro-board/board-settings'

// Letting guests stay is a second click, after the one that makes it private.
const GRACE_MS = 10_000

/**
 * Loads the board again soon after it was closed to all but its members, unless
 * that is undone by then. The server knows who may stay, and has another screen
 * for everyone else: see `useBoardReload`.
 */
export function usePrivateCheck(reload: () => Promise<void>) {
  const { enabled, subsettings } = useBoardSettings().settings.private
  const isMembersOnly = enabled && !subsettings.openAccess.enabled
  // Whoever opened it while it was like this has been let in.
  const isCheckedRef = useRef(isMembersOnly)

  useEffect(() => {
    if (!isMembersOnly) isCheckedRef.current = false
    if (!isMembersOnly || isCheckedRef.current) return

    const timer = setTimeout(() => {
      isCheckedRef.current = true
      void reload()
    }, GRACE_MS)
    return () => clearTimeout(timer)
  }, [isMembersOnly, reload])
}
