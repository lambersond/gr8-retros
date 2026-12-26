import { useState } from 'react'
import { random, sumBy } from 'lodash'
import { useAuth } from '@/hooks/use-auth'
import { CARD_PADDING, LANE_WIDTH, LINE_HEIGHT } from '@/utils/canvas/constants'
import { cardSize, settleBox, toPoint } from '@/utils/canvas/layout'
import {
  besideChart,
  besideLines,
  chartReach,
  findQuadrant,
  quadrantArea,
} from '@/utils/canvas/quad-chart'
import { countLanes, findSpot, findSpots } from '@/utils/canvas/room'
import type {
  Area,
  CanvasLayout,
  Point,
  QuadChart,
  Rect,
} from '@/utils/canvas/types'

/** The box for a new note: where it is, if it is open, and where it goes next. */
export function useComposer({
  layout,
  chart,
  getVisibleArea,
  show,
  addNotes,
  hidesWriters,
}: {
  /** Without the box. */
  layout: CanvasLayout
  chart?: QuadChart
  getVisibleArea: () => Rect
  /** Brings part of the canvas into view. */
  show: (rect: Rect) => void
  addNotes: (contents: string[], spots: Point[]) => void
  hidesWriters: boolean
}) {
  const { user } = useAuth()
  const [box, setBox] = useState<Rect>()

  const showAt = (
    at: Point,
    taken = Object.values(layout),
    height = cardSize('').height,
  ) => {
    const rect = settleBox(
      { ...toPoint(at), ...cardSize(''), height },
      taken,
      chart,
    )
    setBox(rect)
    show(rect)
  }

  // If it was open already, there is something in it that is too long to add.
  const openAt = (at: Point) => showAt(at, undefined, box?.height)

  // Everyone starts typing at once. In different places, as far as there is
  // room, so they aren't in each other's way. Always in the same one, unless that
  // would say who wrote what.
  const openIn = (area: Area) => {
    const lanes = countLanes(area.width)
    const lane = hidesWriters
      ? random(lanes - 1)
      : sumBy(user.id, char => char.codePointAt(0) ?? 0) % lanes
    const start = { x: area.x + lane * LANE_WIDTH, y: area.y }
    openAt(findSpot(cardSize(''), Object.values(layout), area, start))
  }

  // The notes after one in a quadrant are for that too. Beside the chart, none is
  // put in it just because there is room.
  const getSurroundings = (last: Rect) => {
    const quadrant = findQuadrant(chart, last)
    const taken = Object.values(layout)
    const start = besideLines(chart, last)
    if (!chart) return { area: getVisibleArea(), taken, start }
    return quadrant === undefined
      ? { area: getVisibleArea(), taken: [...taken, chartReach(chart)], start }
      : { area: quadrantArea(chart, quadrant), taken, start }
  }

  // The first goes where the box is, and any others after that. Someone else may
  // have put a note there by now.
  const place = ([first, ...others]: string[], at: Rect) => {
    const size = cardSize(first)
    const placed = settleBox({ ...at, ...size }, Object.values(layout), chart)
    const { area, taken, start } = getSurroundings(placed)
    const sizes = others.map(content => cardSize(content))
    const spots = findSpots(sizes, [...taken, placed], area, start)
    addNotes([first, ...others], [toPoint(placed), ...spots])
    return [placed, ...spots.map((spot, i) => ({ ...spot, ...sizes[i] }))]
  }

  return {
    box,
    /** Where this person is looking, but not in the chart. */
    open: () => openIn(besideChart(getVisibleArea(), chart)),
    openInQuadrant: (quadrant: number) => {
      if (chart) openIn(quadrantArea(chart, quadrant))
    },
    /** With the pointer where the text starts, as far as there is room. */
    openAt: ({ x, y }: Point) => {
      const top = y - CARD_PADDING - LINE_HEIGHT / 2
      openAt(besideLines(chart, { x: x - CARD_PADDING, y: top }, x))
    },
    resize: (height: number) => {
      // On every key, and a new box means laying out all of the canvas again.
      if (!box || height === box.height) return
      setBox({ ...box, height })
      if (height > box.height) show({ ...box, height })
    },
    /** Adds these and moves on to where the next one goes. */
    add: (contents: string[]) => {
      if (!box) return
      const placed = place(contents, box)
      const last = placed.at(-1) ?? box
      const { area, taken, start } = getSurroundings(last)
      const all = [...taken, ...placed]
      const spot = findSpot(cardSize(''), all, area, start)
      showAt(spot, [...Object.values(layout), ...placed])
    },
    /** With what was still in it, if anything. */
    close: (content?: string) => {
      if (box && content) place([content], box)
      setBox(undefined)
    },
  }
}
