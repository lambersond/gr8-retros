import { toNodes, withLocalState } from './nodes'
import { layoutCanvas } from '@/utils/canvas/layout'
import type { CanvasBoard, CanvasCard } from '@/utils/canvas/types'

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
  groups: [{ id: 'g', label: 'Builds', at: { x: 0, y: 0 } }],
}
const nodes = (options: Partial<Parameters<typeof toNodes>[2]> = {}) =>
  toNodes(board, layoutCanvas(board), {
    getLook: column => ({
      titleBg: '',
      titleText: '',
      text: '',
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

  it('says all there is to know about a note', () => {
    expect(nodes().map(node => node.ariaLabel)).toEqual([
      undefined,
      'a, by Ann, in Builds',
      'b, by Ann, in Builds',
      'loose, by Ann, from Went well',
      'new, by Ann, not saved',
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
