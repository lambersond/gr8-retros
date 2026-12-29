import { toNodes, withLocalState } from './nodes'
import { layoutCanvas } from '@/utils/canvas/layout'
import { quadrantRects } from '@/utils/canvas/quad-chart'
import type { CanvasBoard, CanvasCard, QuadChart } from '@/utils/canvas/types'

const card = (id: string, extra: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  content: id,
  column: 'NOTES',
  createdBy: 'Ann',
  at: { x: 0, y: 0 },
  createdAt: new Date(0),
  ...extra,
})
const board: CanvasBoard = {
  cards: [
    card('a', { cardGroupId: 'g' }),
    card('b', { cardGroupId: 'g' }),
    card('loose', { at: { x: 500, y: 0 }, column: 'GOOD' }),
    card('new', { at: { x: 900, y: 0 }, unsaved: 'failed' }),
  ],
  groups: [{ id: 'g', label: 'Builds', column: 'NOTES', at: { x: 0, y: 0 } }],
}
const nodes = (
  options: Partial<Parameters<typeof toNodes>[3]> = {},
  on = board,
) =>
  toNodes(on, layoutCanvas(on), quadrantRects(on, layoutCanvas(on)), {
    getLook: column => ({
      paper: '',
      ink: '',
      from: column === 'GOOD' ? 'Went well' : undefined,
    }),
    showAuthor: true,
    pickedIds: [],
    isLocked: false,
    isTouch: false,
    savingIds: [],
    ...options,
  })

describe('toNodes', () => {
  it.each([
    ['everything that is saved', {}, ['g', 'a', 'b', 'loose']],
    ['nothing on a locked canvas', { isLocked: true }, []],
    ['nothing by a swipe', { isTouch: true }, []],
    [
      'a picked note, and its group, by touch',
      { isTouch: true, pickedIds: ['a'] },
      ['g', 'a'],
    ],
    [
      'nothing in a group that is about to change',
      { savingIds: ['a'] },
      ['loose'],
    ],
  ])('lets people drag %s', (_, options, ids) => {
    const draggable = nodes(options).filter(node => node.draggable)
    expect(draggable.map(node => node.id)).toEqual(ids)
  })

  it('gives the size of everything, so nothing has to be measured', () => {
    expect(nodes().map(node => node.measured)).toEqual(
      nodes().map(({ width, height }) => ({ width, height })),
    )
  })

  it('says all there is to know about a note', () => {
    expect(nodes().map(node => node.ariaLabel)).toEqual([
      undefined,
      'a, by Ann, in Builds',
      'b, by Ann, in Builds',
      'loose, by Ann, from Went well',
      'new, by Ann, not saved',
    ])
  })

  it('goes through a chart by quadrant, and then what is beside it', () => {
    const chart: QuadChart = {
      template: 'swot',
      isOn: true,
      x: 700,
      y: 300,
      names: ['Strengths', 'To fix', 'Opportunities', 'Threats'],
    }
    const all = nodes(
      {},
      {
        ...board,
        cards: [...board.cards, card('far', { at: { x: 3000, y: 0 } })],
        chart,
      },
    )
    expect(all.map(({ id, ariaLabel }) => ariaLabel ?? id)).toEqual([
      'Strengths',
      'g',
      'a, by Ann, in Builds, in Strengths',
      'b, by Ann, in Builds, in Strengths',
      'loose, by Ann, from Went well, in Strengths',
      'To fix',
      'new, by Ann, in To fix, not saved',
      'Opportunities',
      'Threats',
      'far, by Ann',
    ])
    // What a quadrant is for no longer goes with another name.
    const quadrants = all.filter(node => node.type === 'quadrant')
    expect(quadrants.map(({ data }) => [data.hint, data.count])).toEqual([
      ['What we do well', 3],
      [undefined, 1],
      ['What could help us', 0],
      ['What could hurt us', 0],
    ])
  })
})

describe('withLocalState', () => {
  it('keeps what is held draggable, or the drag would never end', () => {
    const others = nodes({ isTouch: true })
    const held = withLocalState(others, { g: { x: 50, y: 0 } }, 'g')
    expect(held.filter(node => node.draggable).map(({ id }) => id)).toEqual([
      'g',
    ])
  })
})
