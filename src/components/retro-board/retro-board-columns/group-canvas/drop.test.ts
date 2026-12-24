import { GAP } from './constants'
import { getDropAction, getPickAction } from './drop'
import { cardsInGroup, layoutCanvas } from './layout'
import type { CanvasBoard, CanvasCard, Rect } from './types'

const card = (id: string, extra: Partial<CanvasCard> = {}): CanvasCard => ({
  id,
  content: 'Standups run long',
  column: 'GOOD',
  createdAt: new Date(2026, 0, 1, 0, 0, id.codePointAt(0)),
  createdBy: 'Ann',
  isDiscussed: false,
  ...extra,
})

// Loose cards a and b in the first column, a pair, and a group of three.
const board: CanvasBoard = {
  columns: ['GOOD', 'MEH', 'BAD', 'SHOUTOUT'],
  cards: [
    card('a'),
    card('b'),
    card('p', { cardGroupId: 'pair' }),
    card('q', { cardGroupId: 'pair' }),
    card('x', { cardGroupId: 'trio' }),
    card('y', { cardGroupId: 'trio' }),
    card('z', { cardGroupId: 'trio' }),
  ],
  groups: [
    { id: 'pair', label: 'Pair', at: { x: 600, y: 0 } },
    { id: 'trio', label: 'Trio', at: { x: 900, y: 0 } },
  ],
}
const layout = layoutCanvas(board)

const middle = ({ x, y, width, height }: Rect) => ({
  x: x + width / 2,
  y: y + height / 2,
})
const EMPTY = { x: 300, y: 700 }

const groupOf = (id: string) =>
  board.cards.find(other => other.id === id)?.cardGroupId

const dropOn = (id: string, targetId: string, fromGroupId = groupOf(id)) =>
  getDropAction(
    board,
    layout,
    { id, fromGroupId },
    { x: layout[targetId].x, y: layout[targetId].y },
    middle(layout[targetId]),
  )

describe('getDropAction', () => {
  it('makes a group where the card it was dropped on is', () => {
    expect(dropOn('b', 'a')).toEqual({
      type: 'group',
      cards: [{ cardId: 'b' }],
      targetCardId: 'a',
      at: { x: layout.a.x - 10, y: layout.a.y },
      places: {},
    })
  })

  it('joins a group when dropped anywhere on it, cards included', () => {
    const joined = { type: 'join', groupId: 'trio', cards: [{ cardId: 'a' }] }
    expect(dropOn('a', 'trio')).toMatchObject(joined)
    expect(dropOn('a', 'y')).toMatchObject(joined)
  })

  it('changes nothing when dropped back in its own group', () => {
    expect(dropOn('x', 'z')).toBeUndefined()
  })

  it('goes by the pointer, not the middle of the card', () => {
    // A tall card held by its top edge: its middle is well past the target.
    const action = getDropAction(
      board,
      { ...layout, b: { ...layout.b, height: 200 } },
      { id: 'b' },
      { x: 0, y: 20 },
      middle(layout.a),
    )
    expect(action).toMatchObject({ type: 'group', targetCardId: 'a' })
  })

  it('ends a pair when one leaves, and the other stays where it is', () => {
    const q = { x: layout.q.x, y: layout.q.y }
    const p = { id: 'p', fromGroupId: 'pair' }
    expect(getDropAction(board, layout, p, EMPTY, EMPTY)).toEqual({
      type: 'leave',
      cards: [{ cardId: 'p', fromGroupId: 'pair' }],
      places: { p: EMPTY, q },
    })
    expect(dropOn('p', 'trio')).toMatchObject({ type: 'join', places: { q } })
  })

  it('leaves the group it was picked up from, not one it is in by now', () => {
    // Someone put b in the pair while it was in hand. The server refuses this.
    expect(dropOn('p', 'a', 'gone')).toMatchObject({
      cards: [{ cardId: 'p', fromGroupId: 'gone' }],
    })
  })

  it('puts a group together with another group, and with nothing else', () => {
    expect(dropOn('trio', 'pair')).toEqual({
      type: 'merge',
      groupId: 'trio',
      targetGroupId: 'pair',
      places: {},
    })
    expect(dropOn('trio', 'a')).toMatchObject({ type: 'move' })
  })

  it.each([
    ['right', 60, layout.trio.x + layout.trio.width + GAP],
    ['left', -60, layout.trio.x - layout.x.width - GAP],
  ])(
    'puts a card let go of just %s of a tall group next to it, not under it',
    (_, beside, x) => {
      const y = layout.trio.y + 50
      const edge =
        beside > 0 ? layout.trio.x + layout.trio.width : layout.trio.x
      const droppedAt = { x: edge + beside - layout.x.width / 2, y }
      expect(
        getDropAction(
          { ...board, groups: [board.groups[1]] },
          layout,
          { id: 'x', fromGroupId: 'trio' },
          droppedAt,
          { x: edge + beside, y },
        ),
      ).toMatchObject({ type: 'leave', places: { x: { x, y } } })
    },
  )

  it('lets a card slide down when it was put under a group, held by its edge', () => {
    const { x, y, width, height } = layout.trio
    const droppedAt = { x: x + 45, y: y + height + 8 }
    const pointer = { x: x + width + 9, y: y + height + 18 }
    expect(
      getDropAction(board, layout, { id: 'a' }, droppedAt, pointer),
    ).toEqual({ type: 'move', places: { a: droppedAt } })
  })

  // Groups made in the columns: stacked, and pushed down from where they belong,
  // because their oldest cards were right under each other.
  it.each([
    ['an older card joins', 'a', 'middle', 'middle'],
    ['another group joins', 'low', 'middle', 'middle'],
    ['its oldest card leaves', 'm', undefined, 'middle'],
    ['the oldest of its two cards leaves', 't', undefined, 'top'],
  ])(
    'keeps a group with no place of its own where it is when %s',
    (_, id, targetId, groupId) => {
      const cards = Object.entries({
        a: undefined,
        t: 'top',
        m: 'middle',
        l: 'low',
        u: 'top',
        n: 'middle',
        o: 'middle',
        k: 'low',
      }).map(([id, cardGroupId], i) =>
        card(id, { cardGroupId, createdAt: new Date(2026, 0, i) }),
      )
      const groups = ['top', 'middle', 'low'].map(id => ({ id, label: id }))
      const stacked: CanvasBoard = { ...board, cards, groups }
      const before = layoutCanvas(stacked)
      const held = {
        id,
        fromGroupId: cards.find(other => other.id === id)?.cardGroupId,
      }
      const at = targetId ? middle(before[targetId]) : EMPTY
      const { places } = getDropAction(stacked, before, held, at, at)!

      const placeWith = (cards: CanvasCard[]) => {
        const { x, y } = layoutCanvas({
          ...board,
          cards: cards.map(other => ({ ...other, at: places[other.id] })),
          groups: groups
            .filter(group => cardsInGroup(cards, group.id).length > 0)
            .map(group => ({ ...group, at: places[group.id] })),
        })[groupId]
        return { x, y }
      }
      const { x, y } = before[groupId]
      expect(placeWith(cards)).toEqual({ x, y })
      const saved = cards.map(other =>
        [other.id, other.cardGroupId].includes(id)
          ? { ...other, cardGroupId: targetId }
          : other,
      )
      expect(placeWith(saved)).toEqual({ x, y })
    },
  )
})

describe('getPickAction', () => {
  it.each([
    ['one loose card', ['a'], undefined],
    [
      'loose cards, grouping them where the last one is',
      ['b', 'a'],
      { type: 'group', targetCardId: 'a', at: { x: 0, y: 0 } },
    ],
    [
      'loose cards and a group',
      ['a', 'x', 'b'],
      {
        type: 'join',
        groupId: 'trio',
        cards: [{ cardId: 'a' }, { cardId: 'b' }],
      },
    ],
    [
      'cards from two groups',
      ['x', 'p'],
      {
        type: 'join',
        groupId: 'trio',
        cards: [{ cardId: 'p', fromGroupId: 'pair' }],
        places: { q: { x: layout.q.x, y: layout.q.y } },
      },
    ],
    [
      'cards from one group',
      ['x'],
      { type: 'leave', cards: [{ cardId: 'x', fromGroupId: 'trio' }] },
    ],
    // Taking out the one before the last ends the group.
    [
      'all cards of a group',
      ['q', 'p'],
      {
        type: 'leave',
        cards: [{ cardId: 'q', fromGroupId: 'pair' }],
        places: { p: { y: layout.p.y }, q: { y: layout.q.y } },
      },
    ],
    [
      'all cards of a group, for another',
      ['x', 'q', 'p'],
      {
        type: 'join',
        groupId: 'trio',
        cards: [{ cardId: 'q', fromGroupId: 'pair' }, { cardId: 'p' }],
      },
    ],
  ])('handles %s', (_, pickedIds, expected) => {
    const action = getPickAction(board, layout, pickedIds)
    if (expected) expect(action).toMatchObject(expected)
    else expect(action).toBeUndefined()
  })
})
