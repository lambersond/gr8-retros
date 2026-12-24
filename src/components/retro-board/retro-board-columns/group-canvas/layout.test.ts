import { omit } from 'lodash'
import { GAP, LINE_HEIGHT } from './constants'
import {
  cardHeight,
  layoutCanvas,
  parsePositions,
  startViewport,
} from './layout'
import type { CanvasBoard, CanvasCard, Rect } from './types'

const COLUMNS = ['GOOD', 'MEH', 'BAD', 'SHOUTOUT']

let age = 0
const card = (id: string, extra: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  content: 'Standups run long',
  column: 'GOOD',
  createdAt: new Date(2026, 0, 1, 0, 0, age++),
  createdBy: 'Ann',
  isDiscussed: false,
  ...extra,
})

const board = (
  cards: CanvasCard[],
  groups: CanvasBoard['groups'] = [],
): CanvasBoard => ({ columns: COLUMNS, cards, groups })

const five = () => ['a', 'b', 'c', 'd', 'e'].map(id => card(id))

describe('cardHeight', () => {
  it.each([
    ['a short card', 'Clear sprint goal', 1],
    ['two lines', 'Standups run long when we go into detail', 2],
    ['line breaks', 'one\ntwo\nthree', 3],
    ['a long link', 'x'.repeat(80), 3],
    ['wide characters', 'あ'.repeat(27), 3],
    ['capitals', 'ALL CAPS ABOUT THE MEETINGS WE KEEP HAVING', 3],
    ['accented capitals', 'ÀÉÎÕÜ'.repeat(8), 3],
    ['symbols', '@'.repeat(27), 3],
  ])('fits %s', (_, content, lines) => {
    expect(cardHeight(content)).toBe(cardHeight('') + (lines - 1) * LINE_HEIGHT)
  })
})

describe('layoutCanvas', () => {
  it('stacks cards under their column, oldest first, in any order given', () => {
    const cards = [...five(), card('m', { column: 'MEH' })]
    const layout = layoutCanvas(board(cards))

    expect(layout.a).toMatchObject({ x: 10, y: 0 })
    expect(layout.b).toMatchObject({ x: 10, y: layout.a.height + GAP })
    expect(layout.m.x).toBeGreaterThan(layout.a.x + layout.a.width)
    expect(layoutCanvas(board(cards.toReversed()))).toEqual(layout)
  })

  it('moves nothing else when a card is added, dragged away or grouped', () => {
    const cards = five()
    const before = layoutCanvas(board(cards))
    const others = omit(before, 'c')

    expect(layoutCanvas(board([...cards, card('new')]))).toMatchObject(before)
    expect(
      layoutCanvas(
        board(
          cards.map(c => (c.id === 'c' ? { ...c, at: { x: 900, y: 0 } } : c)),
        ),
      ),
    ).toMatchObject(others)
    expect(
      layoutCanvas(
        board(
          cards.map(c => (c.id === 'c' ? { ...c, cardGroupId: 'g' } : c)),
          [{ id: 'g', label: '', at: { x: 900, y: 0 } }],
        ),
      ),
    ).toMatchObject(others)
  })

  it('slides only what is under a growing group, and back when it moves', () => {
    const cards = [...five(), card('m', { column: 'MEH' })]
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
    expect(movedAway.c).toEqual(before.c)
    expect(movedAway.d).toEqual(before.d)
  })

  it('keeps a group wrapped around all of its cards', () => {
    const cards = five().map(c => ({ ...c, cardGroupId: 'g' }))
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

  it('shows a group made in the columns view, which has no place yet', () => {
    const cards = five().map(c =>
      c.id === 'b' || c.id === 'c' ? { ...c, cardGroupId: 'g' } : c,
    )
    const layout = layoutCanvas(board(cards, [{ id: 'g', label: 'Phone' }]))

    expect(layout.g).toMatchObject({ x: 0, y: layout.a.height + GAP })
  })
})

describe('startViewport', () => {
  it.each([
    ['a 1024px tablet, never under 12.6px text', 1024, 0.9],
    ['a 1280px laptop', 1280, 1],
    ['a 1920px screen where everything fits', 1920, 1.25],
  ])('zooms for %s', (_, width, zoom) => {
    const cards = five()
    const layout = layoutCanvas(board(cards))
    const view = startViewport(board(cards), layout, { width, height: 556 })
    expect(view.zoom).toBeCloseTo(zoom, 1)
  })
  it('stays at 100% rather than hide more of a tall board', () => {
    const cards = Array.from({ length: 30 }, (_, i) => card(`n${i}`))
    const layout = layoutCanvas(board(cards))
    const view = startViewport(board(cards), layout, {
      width: 1920,
      height: 836,
    })
    expect(view.zoom).toBe(1)
  })
})

describe('parsePositions', () => {
  it('keeps positions, within the canvas, and drops anything else', () => {
    expect(
      parsePositions({
        a: { x: 1.4, y: 20 },
        far: { x: -5, y: 1e9 },
        text: 'x',
        half: { x: 1 },
        notANumber: { x: '1', y: Number.NaN },
      }),
    ).toEqual({ a: { x: 1, y: 20 }, far: { x: 0, y: 10_000 } })
    expect(parsePositions('')).toEqual({})
  })
})
