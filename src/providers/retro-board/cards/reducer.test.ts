import { mapValues, pickBy } from 'lodash'
import {
  BoardCardsFilterOptions,
  BoardCardsInternalActionType,
  BoardCardsMessageType,
  BoardCardsSortOptions,
} from './enums'
import { reducer } from './reducer'
import { createInitialState } from './utils'
import type { BoardCardsReducerAction } from './types'
import type { Board } from '@/types'

const board = { cards: [{ id: 'card-1' }], cardGroups: [] } as unknown as Board

describe('providers/retro-board/cards/reducer', () => {
  it.each([
    [
      'only what was voted for, most votes first',
      { 'card-1': ['ann'] },
      BoardCardsFilterOptions.WITH_VOTES,
      BoardCardsSortOptions.BY_VOTES,
    ],
    [
      'everything, most upvoted first, when nobody voted',
      {},
      BoardCardsFilterOptions.ALL,
      BoardCardsSortOptions.BY_UPVOTES,
    ],
  ])('closes a vote on %s', (_, votingResults, filter, sort) => {
    expect(
      reducer(createInitialState(board), {
        type: BoardCardsInternalActionType.CLOSE_VOTING_RESULTS,
        votingResults,
      }),
    ).toMatchObject({ filter, sort })
  })

  // Messages from different people can arrive in either order.
  it.each([
    [
      'never shows a card in two groups',
      { one: ['a', 'b'] },
      { two: ['b', 'c'] },
      { one: ['a'], two: ['b', 'c'] },
    ],
    [
      'keeps a card that joined before the group was heard of',
      { one: ['a', 'b', 'c'] },
      { one: ['a', 'b'] },
      { one: ['a', 'b', 'c'] },
    ],
  ])('%s', (_, first, second, expected) => {
    const cards = ['a', 'b', 'c'].map(id => ({ id }))
    let state = createInitialState({
      cards,
      cardGroups: [],
    } as unknown as Board)

    for (const [[id, cardIds]] of [first, second].map(groups =>
      Object.entries(groups),
    )) {
      state = reducer(state, {
        type: BoardCardsMessageType.CREATE_CARD_GROUP,
        group: { id, cardIds } as never,
        cardIds,
      })
    }

    expect(mapValues(state.groups, group => group.cardIds)).toEqual(expected)
  })

  // Two people change the same group at once, and the one whose change was
  // saved second sees their own first.
  it.each([
    [
      'keeps a card taken out of a group that has ended since',
      [
        {
          type: BoardCardsMessageType.DELETE_CARD_GROUP,
          groupId: 'g',
          restoredCards: ['a', 'b'].map(cardId => ({ cardId, position: 1 })),
        },
        {
          type: BoardCardsMessageType.REMOVE_CARD_FROM_GROUP,
          cardId: 'c',
          groupId: 'g',
          position: 1,
        },
      ],
      {},
    ],
    [
      'leaves it to the server to end a group someone else is adding to',
      [
        ...['b', 'c'].map(cardId => ({
          type: BoardCardsMessageType.REMOVE_CARD_FROM_GROUP,
          cardId,
          groupId: 'g',
          position: 1,
        })),
        {
          type: BoardCardsMessageType.ADD_CARD_TO_GROUP,
          cardId: 'x',
          groupId: 'g',
        },
      ],
      { a: 'g', x: 'g' },
    ],
    [
      'leaves no card behind in a group that ended',
      [
        {
          type: BoardCardsMessageType.DELETE_CARD_GROUP,
          groupId: 'g',
          restoredCards: [],
        },
      ],
      {},
    ],
  ])('%s', (_, actions, grouped) => {
    let state = createInitialState({
      cards: [
        ...['a', 'b', 'c'].map(id => ({ id, cardGroupId: 'g' })),
        { id: 'x' },
      ],
      cardGroups: [{ id: 'g' }],
    } as unknown as Board)

    for (const action of actions as BoardCardsReducerAction[]) {
      state = reducer(state, action)
    }

    const groupIds = mapValues(state.cards, card => card.cardGroupId)
    expect(pickBy(groupIds)).toEqual(grouped)
  })

  // Like the server does. Where they were before is out of date.
  it.each([
    [
      'its group has ended',
      {
        type: BoardCardsMessageType.DELETE_CARD_GROUP,
        groupId: 'g',
        restoredCards: [{ cardId: 'a', position: 1 }],
      },
    ],
    [
      'the others were completed',
      { type: BoardCardsMessageType.DELETE_COMPLETED_CARDS },
    ],
  ])('leaves a card where its group was once %s', (_, action) => {
    const state = createInitialState({
      cards: [
        { id: 'a', cardGroupId: 'g', canvasX: 1, canvasY: 2, actionItems: [] },
        { id: 'b', cardGroupId: 'g', isDiscussed: true, actionItems: [] },
      ],
      cardGroups: [{ id: 'g', canvasX: 3, canvasY: 4 }],
    } as unknown as Board)

    expect(
      reducer(state, action as BoardCardsReducerAction).cards.a,
    ).toMatchObject({ canvasX: 3, canvasY: 4 })
  })

  it('does not add a comment that came with the loaded board twice', () => {
    const add = {
      type: BoardCardsMessageType.ADD_CARD_COMMENT,
      cardId: 'card-1',
      comment: { id: 'late' },
    } as BoardCardsReducerAction
    const once = reducer(createInitialState(board), add)

    expect(reducer(once, add).cards['card-1'].comments).toHaveLength(
      once.cards['card-1'].comments.length,
    )
  })

  it('shows vote results when the board is loaded again, also of what is new', () => {
    const shown = reducer(createInitialState(board), {
      type: BoardCardsInternalActionType.CLOSE_VOTING_RESULTS,
      votingResults: { 'card-1': ['ann'], new: ['ann', 'bob'], group: ['bob'] },
    })

    const { cards, groups, filter } = reducer(shown, {
      type: BoardCardsInternalActionType.RESYNC_CARDS,
      board: {
        ...board,
        cards: [
          ...board.cards,
          { id: 'new' },
          { id: 'unpopular', cardGroupId: 'group' },
        ],
        cardGroups: [{ id: 'group' }],
      } as Board,
    })

    expect(mapValues(cards, 'votes')).toEqual({
      'card-1': 1,
      new: 2,
      unpopular: 0,
    })
    expect(groups.group.votes).toBe(1)
    expect(filter).toBe(BoardCardsFilterOptions.WITH_VOTES)
  })

  it('takes a card that is deleted out of its group', () => {
    const state = createInitialState({
      cards: [
        { id: 'a', cardGroupId: 'g' },
        { id: 'b', cardGroupId: 'g' },
      ],
      cardGroups: [{ id: 'g' }],
    } as unknown as Board)

    const { groups } = reducer(state, {
      type: BoardCardsMessageType.DELETE_CARD,
      cardId: 'a',
    })

    expect(groups.g.cardIds).toEqual(['b'])
  })

  it('takes groups along when the type of a column changes', () => {
    const state = createInitialState({
      cards: [
        { id: 'a', column: 'GOOD' },
        { id: 'b', column: 'BAD', cardGroupId: 'g' },
      ],
      cardGroups: [{ id: 'g', column: 'GOOD' }, { id: 'empty' }],
    } as unknown as Board)

    const { cards, groups } = reducer(state, {
      type: BoardCardsMessageType.UPDATE_CARDS_COLUMN,
      columnCorrections: [{ from: 'GOOD', to: 'START' }],
    })

    expect(mapValues(cards, 'column')).toEqual({ a: 'START', b: 'BAD' })
    // What has nothing in it was left behind when the board was cleared.
    expect(mapValues(groups, 'column')).toStrictEqual({ g: 'START' })
  })

  it('puts cards and groups somewhere else on a canvas', () => {
    const state = createInitialState({
      cards: [{ id: 'a' }, { id: 'b', cardGroupId: 'g' }],
      cardGroups: [{ id: 'g' }],
    } as unknown as Board)

    const { cards, groups } = reducer(state, {
      type: BoardCardsMessageType.MOVE_ITEMS,
      places: { a: { x: 1, y: 2 }, g: { x: 3, y: 4 }, gone: { x: 5, y: 6 } },
    })

    expect(cards).toEqual({
      a: { ...state.cards.a, canvasX: 1, canvasY: 2 },
      b: state.cards.b,
    })
    expect(groups.g).toMatchObject({ canvasX: 3, canvasY: 4 })
    expect(Object.keys(groups)).toEqual(['g'])
  })

  // The others are only drawn again when they are a different object.
  it.each<[string, BoardCardsReducerAction, string[]]>([
    [
      'changes',
      { type: BoardCardsMessageType.TOGGLE_UPVOTE, cardId: 'a', userId: 'ann' },
      ['a', 'b'],
    ],
    [
      'is deleted',
      { type: BoardCardsMessageType.DELETE_CARD, cardId: 'a' },
      ['b'],
    ],
  ])('leaves the other cards alone when one %s', (_, action, left) => {
    const before = createInitialState({
      cards: ['a', 'b'].map(id => ({ id, upvotedBy: [] })),
      cardGroups: [],
    } as unknown as Board)
    const { a, b } = before.cards

    const { cards } = reducer(before, action)

    expect(Object.keys(cards)).toEqual(left)
    expect(cards.b).toBe(b)
    expect(cards.a).not.toBe(a)
    expect(before.cards).toEqual({ a: { id: 'a', upvotedBy: [] }, b })
  })

  // Who added it hears of it twice, and a lot can happen in between.
  it('does not take a card back to how it was when it was added', () => {
    const state = createInitialState({
      cards: [{ id: 'a', content: 'Edited since', cardGroupId: 'g' }],
      cardGroups: [{ id: 'g' }],
    } as unknown as Board)

    const card = { id: 'a', content: 'First' } as never
    expect(
      reducer(state, { type: BoardCardsMessageType.ADD_CARD, card }),
    ).toEqual(state)
  })
})
