import { useEffect, useRef } from 'react'
import type { Rect } from '@/utils/canvas/types'

/**
 * Keeps what someone is typing in view: when it gets larger or someone else moves
 * it, and when a panel or the keyboard of a phone takes up room.
 */
export function useInView(
  rect: Rect | undefined,
  hasPanel: boolean,
  show: (rect: Rect) => void,
) {
  useEffect(() => {
    if (rect) show(rect)
  }, [rect?.x, rect?.y, rect?.height, hasPanel])

  const showRef = useRef(() => {})
  useEffect(() => {
    showRef.current = () => rect && show(rect)
  })
  useEffect(() => {
    const viewport = globalThis.visualViewport
    if (!viewport) return
    let { height } = viewport
    const handleResize = () => {
      // Not with more room: they can have gone to look at something else.
      if (viewport.height < height) showRef.current()
      height = viewport.height
    }
    viewport.addEventListener('resize', handleResize)
    return () => viewport.removeEventListener('resize', handleResize)
  }, [])
}
