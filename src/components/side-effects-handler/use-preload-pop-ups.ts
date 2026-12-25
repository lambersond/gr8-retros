import { useEffect } from 'react'
import { AddCommentForm } from '../comments-sidebar/add-comment-form'
import { MODALS } from '@/modals'

const BOARD_SETTLED_MS = 2000

/**
 * Fetches what opens on a click once the board itself is up, so that the first
 * click doesn't have to wait for it.
 */
export function usePreloadPopUps() {
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const popUp of [AddCommentForm, ...Object.values(MODALS)]) {
        void popUp.preload()
      }
    }, BOARD_SETTLED_MS)

    return () => clearTimeout(timer)
  }, [])
}
