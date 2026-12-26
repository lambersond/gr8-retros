import { fitCanvas } from './fit-canvas'
import type { Rect } from '@/utils/canvas/types'

const SCREEN = { width: 1400, height: 800 }
const CHART: Rect[] = [{ x: -1600, y: 0, width: 1520, height: 1240 }]
const note = (x: number, y = 0): Rect => ({ x, y, width: 216, height: 92 })

/** Which part of the canvas is on screen. */
const seen = (items: Rect[], quadrants: Rect[] = [], screen = SCREEN) => {
  const { x, y, zoom } = fitCanvas(items, quadrants, screen)!
  return {
    zoom,
    left: -x / zoom,
    top: -y / zoom,
    right: (screen.width - x) / zoom,
    bottom: (screen.height - y) / zoom,
  }
}

describe('fitCanvas', () => {
  it('leaves an empty canvas as it is', () => {
    expect(fitCanvas([], [], SCREEN)).toBeUndefined()
  })

  it('never makes notes too small to read', () => {
    expect(seen([note(0), note(500)]).zoom).toBe(1)
    expect(seen([note(0), note(9000)]).zoom).toBe(0.5)
  })

  it('shows a chart and what is beside it, if that can still be read', () => {
    const { zoom, left, right } = seen([note(24), note(700)], CHART)
    expect(zoom).toBeGreaterThanOrEqual(0.4)
    expect(left).toBeLessThan(-1600)
    expect(right).toBeGreaterThan(916)
  })

  it.each([
    ['a laptop', SCREEN],
    ['a phone', { width: 390, height: 600 }],
  ])('starts with all of the chart on %s if there is more', (_, screen) => {
    const { left, right, top, bottom } = seen([note(24, 9000)], CHART, screen)
    expect(left).toBeLessThan(-1600)
    expect(right).toBeGreaterThan(-1600 + 1520)
    expect(top).toBeLessThan(0)
    expect(bottom).toBeGreaterThan(1240)
  })
})
