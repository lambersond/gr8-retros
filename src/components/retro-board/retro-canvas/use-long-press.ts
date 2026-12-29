import { useEffect, useRef } from 'react'
import type { Point } from '@/utils/canvas/types'

// Android has its own idea of a long press, which selects text. By now that is
// over, so it can't select any of what this opens.
const LONG_PRESS_MS = 600
// A finger is never quite still.
const MAX_MOVE = 8

type Press = { at: Point; timer: ReturnType<typeof setTimeout> }

/**
 * Says when someone keeps a finger or a pen on a note, and when they let go after
 * that. A mouse has a double click for it: that is held to drag.
 */
export function useLongPress(
  onLongPress: (noteId: string) => void,
  onLetGo: () => void,
) {
  const pressRef = useRef<Press>(undefined)
  const isLongRef = useRef(false)
  // As it is by the time it is called.
  const onLongPressRef = useRef(onLongPress)
  useEffect(() => {
    onLongPressRef.current = onLongPress
  })

  const cancel = () => {
    clearTimeout(pressRef.current?.timer)
    pressRef.current = undefined
  }
  useEffect(() => cancel, [])

  const end = () => {
    cancel()
    if (isLongRef.current) onLetGo()
  }

  return {
    onPointerDown: (event: React.PointerEvent) => {
      // A second finger zooms. After a long press it changes nothing.
      cancel()
      if (event.isPrimary) isLongRef.current = false
      const note = (event.target as HTMLElement).closest<HTMLElement>(
        '.react-flow__node-card',
      )
      const id = note?.dataset.id
      if (!id || !event.isPrimary || event.pointerType === 'mouse') return
      const at = { x: event.clientX, y: event.clientY }
      const timer = setTimeout(() => {
        isLongRef.current = true
        onLongPressRef.current(id)
      }, LONG_PRESS_MS)
      pressRef.current = { at, timer }
    },
    onPointerMove: ({ clientX, clientY }: React.PointerEvent) => {
      const at = pressRef.current?.at
      if (at && Math.hypot(clientX - at.x, clientY - at.y) > MAX_MOVE) cancel()
    },
    onPointerUp: end,
    onPointerCancel: end,
    // Some browsers still make a click of it, which by now can be on something
    // else. On its way in: React Flow stops it from getting out.
    onTouchEndCapture: (event: React.TouchEvent) => {
      if (isLongRef.current && event.cancelable) event.preventDefault()
    },
  }
}
