import { omit } from 'lodash'
import { CANVAS_LIMIT, GAP, LINE_HEIGHT } from './constants'
import { cardSize, layoutCanvas, toPlaces } from './layout'
import type { CanvasBoard, CanvasCard, Rect } from './types'

let age = 0
const card = (id: string, extra: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  content: 'Standups run long',
  createdAt: new Date(2026, 0, 1, 0, 0, age++),
  column: 'NOTES',
  createdBy: 'Ann',
  at: { x: 0, y: 0 },
  ...extra,
})

const board = (
  cards: CanvasCard[],
  groups: CanvasBoard['groups'] = [],
): CanvasBoard => ({ cards, groups })

const STEP = cardSize('one line').height + GAP
const column = () =>
  ['a', 'b', 'c', 'd', 'e'].map((id, i) =>
    card(id, { at: { x: 0, y: i * STEP } }),
  )

describe('cardSize', () => {
  it.each([
    ['a short card', 'Clear sprint goal', 1],
    ['two lines', 'Standups run long when we go into detail', 2],
    ['line breaks', 'one\ntwo\nthree', 3],
    ['a long link', 'x'.repeat(80), 3],
    ['wide characters', 'あ'.repeat(27), 3],
    ['capitals', 'ALL CAPS ABOUT THE MEETINGS WE KEEP HAVING', 3],
    ['accented capitals', 'ÀÉÎÕÜ'.repeat(8), 3],
    ['symbols', '@'.repeat(27), 3],
    ['older emoji', '✅'.repeat(10), 2],
  ])('fits %s', (_, content, lines) => {
    // Under two empty lines, as every card has room for three.
    expect(cardSize(`\n\n${content}`).height).toBe(
      cardSize('').height + (lines - 1) * LINE_HEIGHT,
    )
  })

  it('is no smaller for a single word', () => {
    expect(cardSize('Hi')).toEqual(cardSize('one\ntwo\nthree'))
  })
})

describe('layoutCanvas', () => {
  it('leaves cards where they were put, and keeps them from overlapping', () => {
    const cards = [
      card('a', { at: { x: -500, y: 40 } }),
      card('b', { at: { x: 300, y: 0 } }),
      card('c', { at: { x: 310, y: 10 } }),
    ]
    const layout = layoutCanvas(board(cards))

    expect(layout.a).toMatchObject({ x: -500, y: 40 })
    expect(layout.b).toMatchObject({ x: 300, y: 0 })
    expect(layout.c).toMatchObject({ x: 310, y: STEP })
    // Everyone gets them in another order.
    expect(layoutCanvas(board(cards.toReversed()))).toEqual(layout)
  })

  it('slides only what is under a growing group, and back when it moves', () => {
    const cards = [...column(), card('m', { at: { x: 400, y: STEP } })]
    const before = layoutCanvas(board(cards))
    const grouped = cards.map(c =>
      c.id === 'b' || c.id === 'e' ? { ...c, cardGroupId: 'g' } : c,
    )
    const inPlace = layoutCanvas(
      board(grouped, [{ id: 'g', label: '', at: { x: 0, y: before.b.y } }]),
    )

    expect(inPlace.a).toEqual(before.a)
    expect(inPlace.m).toEqual(before.m)
    expect(inPlace.c.y).toBe(inPlace.g.y + inPlace.g.height + GAP)
    expect(inPlace.d.y).toBe(inPlace.c.y + inPlace.c.height + GAP)

    const movedAway = layoutCanvas(
      board(grouped, [{ id: 'g', label: '', at: { x: 900, y: 0 } }]),
    )
    expect(movedAway).toMatchObject(omit(before, ['b', 'e']))
  })

  it('keeps clear of the box someone is typing in', () => {
    const box = { x: 0, y: STEP, width: 216, height: 200 }
    const layout = layoutCanvas(board(column()), [box])

    expect(layout.a.y).toBe(0)
    expect(layout.b.y).toBe(box.y + box.height + GAP)
    expect(layout.c.y).toBe(layout.b.y + STEP)
  })

  it('keeps a group wrapped around all of its cards', () => {
    const cards = column().map(c => ({ ...c, cardGroupId: 'g' }))
    const { g, ...inside } = layoutCanvas(
      board(cards, [{ id: 'g', label: '', at: { x: 0, y: 0 } }]),
    )
    const within = (inner: Rect) =>
      inner.x >= g.x &&
      inner.x + inner.width <= g.x + g.width &&
      inner.y >= g.y &&
      inner.y + inner.height <= g.y + g.height

    expect(Object.values(inside).every(rect => within(rect))).toBe(true)
  })
})

describe('toPlaces', () => {
  it('keeps places, within the canvas, and drops anything else', () => {
    expect(
      toPlaces({
        a: { x: 1.4, y: -20 },
        far: { x: -1e9, y: 1e9 },
        text: 'x',
        half: { x: 1 },
        notANumber: { x: '1', y: Number.NaN },
      }),
    ).toEqual({
      a: { x: 1, y: -20 },
      far: { x: -CANVAS_LIMIT, y: CANVAS_LIMIT },
    })
    expect(toPlaces('')).toEqual({})
  })

  it('keeps no more than are saved at once', () => {
    const many = Array.from({ length: 51 }, () => ({ x: 0, y: 0 }))
    expect(Object.keys(toPlaces({ ...many }))).toHaveLength(50)
  })
})
