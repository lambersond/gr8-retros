import { act, renderHook } from '@test-utils'
import { BoardCardsMessageType } from '../enums'
import { BoardCardsProvider, useBoardCards } from '../provider'
import { useBoardCardsMessageHandlers } from './use-board-cards-message-handlers'
import type { Board } from '@/types'

jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({ columns: [{ id: 'was-a-group' }] }),
}))

const board = {
  id: 'board-1',
  cards: [{ id: 'a' }, { id: 'b' }],
  cardGroups: [],
} as unknown as Board

describe('useBoardCardsMessageHandlers', () => {
  it('ignores news about a group that has become a column', () => {
    const { result } = renderHook(
      () => ({ handlers: useBoardCardsMessageHandlers(), ...useBoardCards() }),
      {
        wrapper: ({ children }) => (
          <BoardCardsProvider board={board}>{children}</BoardCardsProvider>
        ),
      },
    )
    const groupTogether = (id: string) =>
      act(() =>
        result.current.handlers[BoardCardsMessageType.CREATE_CARD_GROUP]({
          payload: { group: { id }, cardIds: ['a', 'b'] },
        }),
      )

    groupTogether('was-a-group')
    expect(result.current.groups).toEqual({})
    groupTogether('new')
    expect(Object.keys(result.current.groups)).toEqual(['new'])
  })
})
