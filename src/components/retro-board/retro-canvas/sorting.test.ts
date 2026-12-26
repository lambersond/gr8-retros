import { sortNotes } from './sorting'
import { GAP } from '@/utils/canvas/constants'
import { layoutCanvas } from '@/utils/canvas/layout'
import { besideChart, quadrantArea } from '@/utils/canvas/quad-chart'
import type { CanvasNode } from './types'
import type { CanvasBoard, CanvasCard, QuadChart } from '@/utils/canvas/types'

const chart: QuadChart = {
  template: 'swot',
  isOn: true,
  x: 0,
  y: 0,
  names: ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'],
}
const FAR = 2000
const card = (id: string, extra: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  content: id,
  column: 'NOTES',
  createdBy: 'Ann',
  createdAt: new Date(0),
  at: { x: FAR, y: 0 },
  ...extra,
})
const board: CanvasBoard = {
  chart,
  cards: [
    card('sorted', { at: { x: 100, y: 100 } }),
    card('in-group', { cardGroupId: 'g' }),
    card('also-in-group', { cardGroupId: 'g' }),
    card('first'),
    card('last'),
    card('new', { unsaved: 'saving' }),
  ],
  groups: [{ id: 'g', label: 'Builds', column: 'NOTES', at: { x: FAR, y: 0 } }],
}
const layout = layoutCanvas(board)
const nodes = board.cards.map(({ id }) => ({ id, type: 'card' }) as CanvasNode)
const VISIBLE = { x: -800, y: -600, width: 2600, height: 1200 }
const sort = (cardIds: string[], quadrant?: number, on = board) =>
  sortNotes(on, layout, nodes, cardIds, VISIBLE, quadrant)

describe('sortNotes', () => {
  it('moves notes, with the group they are in, to where there is room', () => {
    const { x, y } = quadrantArea(chart, 0)
    expect(sort(['in-group', 'first', 'also-in-group'], 0)?.places).toEqual({
      g: { x, y },
      first: { x, y: y + layout.g.height + GAP },
    })
    const beside = besideChart(VISIBLE, chart)
    expect(sort(['sorted'])).toMatchObject({
      places: { sorted: { x: beside.x, y: beside.y } },
      text: 'Moved beside the chart.',
    })
  })

  it.each([
    ['the next one that is not in a quadrant', ['first'], 'last', 4],
    ['the first one after the last', ['new', 'last'], 'new', 4],
    ['the next one after all of a group', ['in-group'], 'first', 3],
    ['the same one if it was in a quadrant', ['sorted'], 'sorted', 5],
  ])('goes on with %s', (_, cardIds, nextId, left) => {
    expect(sort(cardIds, 1)).toMatchObject({
      nextId,
      text: `Moved to Weaknesses. ${left} left.`,
    })
  })

  it('stays with the last one if no other is left', () => {
    const only = { ...board, cards: [card('last')], groups: [] }
    expect(
      sortNotes(only, layout, nodes.slice(4, 5), ['last'], VISIBLE, 1),
    ).toMatchObject({ nextId: 'last', text: 'Moved to Weaknesses. 0 left.' })
  })

  it('does nothing for a note that is not saved yet, or without a chart', () => {
    expect(sort(['new'], 1)).toBeUndefined()
    expect(sort(['first'], 1, { ...board, chart: undefined })).toBeUndefined()
  })
})
