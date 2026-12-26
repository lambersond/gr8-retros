import { useRef } from 'react'
import { getViewportForBounds, type ReactFlowInstance } from '@xyflow/react'
import { useMediaQuery } from '@/hooks/use-media-query'
import { GAP } from '@/utils/canvas/constants'
import type { CanvasNode } from './types'
import type { CanvasLayout, Point, Rect } from '@/utils/canvas/types'

// From the edge of the screen, and clear of the zoom buttons on the right and
// of what can be done with a note at the bottom.
const EDGE = 24
const ZOOM_BUTTONS = 32
const TOOLBAR = 48
export const MIN_ZOOM = 0.25
// Smaller than this, what is typed can't be read.
const MIN_TYPING_ZOOM = 0.7
const GLIDE_MS = 200

const boundsOf = (rects: Rect[]): Rect => {
  const x = Math.min(...rects.map(rect => rect.x))
  const y = Math.min(...rects.map(rect => rect.y))
  return {
    x,
    y,
    width: Math.max(...rects.map(rect => rect.x + rect.width)) - x,
    height: Math.max(...rects.map(rect => rect.y + rect.height)) - y,
  }
}

const isWithin = (rect: Rect, area: Rect) =>
  rect.x >= area.x &&
  rect.y >= area.y &&
  rect.x + rect.width <= area.x + area.width &&
  rect.y + rect.height <= area.y + area.height

// How far to move what is shown between `start` and `start + room` to get all of
// this in, or at least where it begins.
const shift = (from: number, size: number, start: number, room: number) =>
  Math.max(start - from, Math.min(0, start + room - from - size))

/** Which part of the canvas this person is looking at. */
export function useViewport(areaRef: React.RefObject<HTMLElement | null>) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)')
  const duration = isStill ? 0 : GLIDE_MS
  const flowRef = useRef<ReactFlowInstance<CanvasNode>>(undefined)

  const toCanvas = (at: Point) =>
    flowRef.current?.screenToFlowPosition(at) ?? { x: 0, y: 0 }

  const getVisibleArea = (): Rect => {
    const screen = areaRef.current?.getBoundingClientRect()
    if (!screen) return { x: 0, y: 0, width: 0, height: 0 }
    const from = toCanvas({ x: screen.left + EDGE, y: screen.top + EDGE })
    const to = toCanvas({
      x: screen.right - EDGE - ZOOM_BUTTONS,
      y: screen.bottom - EDGE - TOOLBAR,
    })
    return { ...from, width: to.x - from.x, height: to.y - from.y }
  }

  /** Moves no further than it has to. */
  const show = (rect: Rect) => {
    const area = getVisibleArea()
    const flow = flowRef.current
    if (!flow || isWithin(rect, area)) return
    const { x, y, zoom } = flow.getViewport()
    void flow.setViewport(
      {
        x: x + zoom * shift(rect.x, rect.width, area.x, area.width),
        y: y + zoom * shift(rect.y, rect.height + GAP, area.y, area.height),
        zoom,
      },
      { duration },
    )
  }

  return {
    getVisibleArea,
    toCanvas,
    /** Starts with everything in view, unless it would be too small to read. */
    start: (instance: ReactFlowInstance<CanvasNode>, layout: CanvasLayout) => {
      flowRef.current = instance
      const screen = areaRef.current?.getBoundingClientRect()
      const rects = Object.values(layout)
      if (!screen || rects.length === 0) return
      const { width, height } = screen
      const bounds = boundsOf(rects)
      void instance.setViewport(
        getViewportForBounds(bounds, width, height, 0.5, 1, `${EDGE}px`),
      )
    },
    show,
    /** Also large enough to read what is typed there. */
    showForTyping: (rect: Rect) => {
      const flow = flowRef.current
      if (!flow || flow.getZoom() >= MIN_TYPING_ZOOM) return show(rect)
      const { x, y, width, height } = rect
      void flow.setCenter(x + width / 2, y + height / 2, { zoom: 1, duration })
    },
  }
}
