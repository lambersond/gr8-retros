import { useCallback, useEffect, useRef } from 'react'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'

/**
 * The invite link only comes with the board, and only to those who may copy it.
 * So for them the board is loaded again when someone makes a link, for which
 * this returns the message handler, and when their role starts to allow it.
 */
export function useInviteReload(reload: () => Promise<void>) {
  const { userPermissions } = useBoardPermissions()
  const mayCopy = userPermissions['private.copyLink']
  const couldCopyRef = useRef(mayCopy)

  useEffect(() => {
    if (mayCopy && !couldCopyRef.current) void reload()
    couldCopyRef.current = mayCopy
  }, [mayCopy, reload])

  return useCallback(() => {
    if (mayCopy) void reload()
  }, [mayCopy, reload])
}
