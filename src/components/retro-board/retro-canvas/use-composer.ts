import { useState } from 'react'
import { random, sumBy } from 'lodash'
import { useAuth } from '@/hooks/use-auth'
import { LANE_WIDTH } from '@/utils/canvas/constants'
import { cardSize, slideDown, toPoint } from '@/utils/canvas/layout'
import { countLanes, findSpot, findSpots } from '@/utils/canvas/room'
import type { CanvasLayout, Point, Rect } from '@/utils/canvas/types'

/** The box for a new note: where it is, if it is open, and where it goes next. */
export function useComposer({
  layout,
  getVisibleArea,
  show,
  addNotes,
  hidesWriters,
}: {
  /** Without the box. */
  layout: CanvasLayout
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
    const rect = slideDown({ ...toPoint(at), ...cardSize(''), height }, taken)
    setBox(rect)
    show(rect)
  }

  // If it was open already, there is something in it that is too long to add.
  const openAt = (at: Point) => showAt(at, undefined, box?.height)

  // Everyone starts typing at once. In different places, as far as there is
  // room, so they aren't in each other's way. Always in the same one, unless that
  // would say who wrote what.
  const open = () => {
    const area = getVisibleArea()
    const lanes = countLanes(area.width)
    const lane = hidesWriters
      ? random(lanes - 1)
      : sumBy(user.id, char => char.codePointAt(0) ?? 0) % lanes
    const start = { x: area.x + lane * LANE_WIDTH, y: area.y }
    openAt(findSpot('', Object.values(layout), area, start))
  }

  // The first goes where the box is, and any others after that. Someone else may
  // have put a note there by now.
  const place = ([first, ...others]: string[], at: Rect) => {
    const taken = Object.values(layout)
    const placed = slideDown({ ...at, ...cardSize(first) }, taken)
    const spots = [
      toPoint(placed),
      ...findSpots(others, [...taken, placed], getVisibleArea(), placed),
    ]
    addNotes([first, ...others], spots)
    return spots.map((spot, i) => ({
      ...spot,
      ...cardSize(i === 0 ? first : others[i - 1]),
    }))
  }

  return {
    box,
    open,
    openAt,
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
      const taken = [...Object.values(layout), ...placed]
      const last = placed.at(-1)
      showAt(findSpot('', taken, getVisibleArea(), last), taken)
    },
    /** With what was still in it, if anything. */
    close: (content?: string) => {
      if (box && content) place([content], box)
      setBox(undefined)
    },
  }
}
