import { act, renderHook } from '@test-utils'
import { BoardCardsProvider, useBoardCards } from '../provider'
import { useGroupActions } from './use-group-actions'
import * as cardGroupService from '@/server/card-group/card-group-service'
import { mockFetch } from '@/utils/test-utils-node'
import type { Board } from '@/types'

const mockPublish = jest.fn()
let mockIsAiNaming = false

jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockPublish }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/providers/ably', () => ({ ABLY_RECONNECTED_EVENT: 'reconnected' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    settings: {
      dragAndDrop: { subsettings: { aiNaming: { enabled: mockIsAiNaming } } },
    },
  }),
}))
jest.mock('@/server/board', () => ({}))
jest.mock('@/server/card-group/card-group-service', () => ({
  groupCards: jest.fn(),
  joinCardGroup: jest.fn(),
  mergeCardGroups: jest.fn(),
}))
jest.mock('@/utils/telemetry')

const service = jest.mocked(cardGroupService)
const saved = () => ({
  group: { id: 'new', label: 'Flaky tests', cardIds: ['a', 'b'] } as never,
  ended: { groupId: 'old', restoredCards: [] },
})

const board = {
  id: 'board-1',
  cards: [
    { id: 'a', cardGroupId: 'old', content: 'Slow builds' },
    { id: 'b', content: 'Flaky tests' },
  ],
  cardGroups: [{ id: 'old', label: 'Old' }],
} as unknown as Board

const setUp = () =>
  renderHook(() => ({ ...useGroupActions(), ...useBoardCards() }), {
    wrapper: ({ children }) => (
      <BoardCardsProvider board={board}>{children}</BoardCardsProvider>
    ),
  })

const DROP = {
  cardId: 'a',
  targetCardId: 'b',
  fromGroupId: 'old',
  column: 'GOOD',
  position: 1,
}

describe('providers/retro-board/cards/hooks/use-group-actions', () => {
  beforeEach(() => {
    mockIsAiNaming = false
    mockPublish.mockResolvedValue({})
  })

  it('shows a saved group here and to everyone, in one message', async () => {
    service.groupCards.mockResolvedValue(saved())
    const { result } = setUp()

    await act(() => result.current.groupCards(DROP))

    expect(Object.keys(result.current.groups)).toEqual(['new'])
    expect(result.current.cards.a.cardGroupId).toBe('new')
    expect(mockPublish).toHaveBeenCalledTimes(1)
    expect(
      mockPublish.mock.lastCall[0].map(
        (message: { data: { type: string } }) => message.data.type,
      ),
    ).toEqual(['CREATE_CARD_GROUP', 'DELETE_CARD_GROUP'])
  })

  it.each([
    ['failed', () => Promise.reject(new Error('Offline'))],
    ['changed', async () => undefined as never],
  ])(
    'leaves the board alone and says so when it %s',
    async (problem, reply) => {
      service.groupCards.mockImplementation(reply)
      const { result } = setUp()

      const outcome = await act(() => result.current.groupCards(DROP))

      expect(outcome).toBe(problem)
      expect(result.current.problem).toBe(problem)
      expect(result.current.cards.a.cardGroupId).toBe('old')
      expect(mockPublish).not.toHaveBeenCalled()

      service.groupCards.mockResolvedValue(saved())
      await act(() => result.current.groupCards(DROP))
      expect(result.current.problem).toBeUndefined()
    },
  )

  it('gives a new group a place before anyone hears of it', async () => {
    const { group } = saved()
    service.groupCards.mockResolvedValue({ group, ended: undefined })
    const { result } = setUp()
    const place = jest.fn()

    await act(() => result.current.groupCards(DROP, place))

    expect(place).toHaveBeenCalledWith(group)
    expect(place.mock.invocationCallOrder[0]).toBeLessThan(
      mockPublish.mock.invocationCallOrder[0],
    )
  })

  // `x` was in the group when this was saved, but may have been taken out since.
  it.each([
    [
      'merging',
      service.mergeCardGroups,
      { group: { id: 'new', cardIds: ['x', 'a'] }, movedCardIds: ['a'] },
      ({ mergeGroups }: ReturnType<typeof useGroupActions>) =>
        mergeGroups({ sourceGroupId: 'old', targetGroupId: 'new' }),
      ['a'],
    ],
    [
      'grouping',
      service.groupCards,
      { group: { id: 'new', cardIds: ['x', 'a', 'b'] } },
      ({ groupCards }: ReturnType<typeof useGroupActions>) => groupCards(DROP),
      ['a', 'b'],
    ],
  ])(
    'only shares the cards it moved when %s',
    async (_, method, reply, run, cardIds) => {
      method.mockResolvedValue(reply as never)
      const { result } = setUp()

      await act(() => run(result.current))

      const [message] = mockPublish.mock.lastCall[0]
      expect(message.data.payload.cardIds).toEqual(cardIds)
    },
  )

  it('ends the group a card was the last but one in when it joins another', async () => {
    service.joinCardGroup.mockResolvedValue({
      group: { id: 'new' },
      ended: { groupId: 'old', restoredCards: [] },
    } as never)
    const { result } = setUp()

    await act(() =>
      result.current.joinGroup({
        cardId: 'a',
        fromGroupId: 'old',
        cardGroupId: 'new',
      }),
    )

    expect(result.current.groups).toEqual({})
  })

  it.each([
    ['names a group just made', undefined, ['a', 'b'], 1],
    ['leaves a name someone typed', 'Builds', ['a', 'b'], 0],
    ['leaves a group that was there already', undefined, ['a', 'b', 'c'], 0],
  ])('AI %s', async (_, label, cardIds, calls) => {
    mockIsAiNaming = true
    mockFetch({ responseData: { label: 'Pipeline' } })
    const group = { id: 'new', label: label ?? 'Slow builds', cardIds } as never
    service.groupCards.mockResolvedValue({ group, ended: undefined })
    const { result } = setUp()

    await act(() => result.current.groupCards({ ...DROP, label }))

    expect(globalThis.fetch).toHaveBeenCalledTimes(calls)
    expect(mockPublish).toHaveBeenCalledTimes(1 + calls)
    expect(result.current.groups.new.label).toBe(
      calls ? 'Pipeline' : (label ?? 'Slow builds'),
    )
    expect(result.current.groups.new.isGeneratingLabel).toBeFalsy()
  })
})
