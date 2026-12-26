import { clamp } from 'lodash'
import type { Rect, Size } from '@/utils/canvas/types'
import type { Viewport } from '@xyflow/react'

/** From the edge of the screen. */
export const EDGE = 24
// Nearer to it than 40 pixels, the canvas moves along with what is dragged, so
// no quadrant is there.
const CHART_EDGE = 48
export const MIN_ZOOM = 0.25
// Smaller than this, notes are hard to read. With a chart they may be a little
// smaller: it takes seeing where they go.
const MIN_FIT = 0.5
const MIN_CHART_FIT = 0.4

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

/**
 * What to look at first: everything, unless it would be too small to read. With
 * a chart, all of that then, at the left edge, and as much of what is beside it
 * as there is room for.
 */
export function fitCanvas(
  items: Rect[],
  quadrants: Rect[],
  { width, height }: Size,
): Viewport | undefined {
  const all = [...items, ...quadrants]
  const edge = quadrants.length > 0 ? CHART_EDGE : EDGE
  if (all.length === 0) return
  const fit = (rects: Rect[], minZoom: number) => {
    const bounds = boundsOf(rects)
    const zoom = clamp(
      Math.min(
        (width - 2 * edge) / bounds.width,
        (height - 2 * edge) / bounds.height,
      ),
      minZoom,
      1,
    )
    return {
      x: width / 2 - (bounds.x + bounds.width / 2) * zoom,
      y: height / 2 - (bounds.y + bounds.height / 2) * zoom,
      zoom,
    }
  }
  if (quadrants.length === 0) return fit(all, MIN_FIT)

  const everything = fit(all, MIN_ZOOM)
  if (everything.zoom >= MIN_CHART_FIT) return everything
  const zoom = Math.min(MIN_CHART_FIT, fit(quadrants, MIN_ZOOM).zoom)
  const chart = boundsOf(quadrants)
  // In the middle of a phone, where there is no room for anything else.
  const left = Math.min(edge, (width - chart.width * zoom) / 2)
  return { x: left - chart.x * zoom, y: edge - chart.y * zoom, zoom }
}
