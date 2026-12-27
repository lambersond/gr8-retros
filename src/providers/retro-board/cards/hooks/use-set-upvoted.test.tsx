import { act, renderHook } from '@test-utils'
import { BoardCardsMessageType } from '../enums'
import { BoardCardsProvider, useBoardCards } from '../provider'
import { useBoardCardsMessageHandlers } from './use-board-cards-message-handlers'
import { useSetUpvoted } from './use-set-upvoted'
import type { Board } from '@/types'

const mockPublish = jest.fn(async () => {})
jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockPublish }),
}))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({ columns: [] }),
}))
jest.mock('@/utils/telemetry')

const board = {
  cards: [{ id: 'a', upvotedBy: ['ann'] }],
  cardGroups: [],
} as unknown as Board

const setUp = () => {
  const { result } = renderHook(
    () => ({
      setUpvoted: useSetUpvoted(),
      handlers: useBoardCardsMessageHandlers(),
      ...useBoardCards(),
    }),
    {
      wrapper: ({ children }) => (
        <BoardCardsProvider board={board}>{children}</BoardCardsProvider>
      ),
    },
  )
  return {
    upvote: (isUpvoted: boolean) =>
      act(async () => result.current.setUpvoted('a', isUpvoted)),
    hear: (userId: string, isUpvoted?: boolean) =>
      act(() =>
        result.current.handlers[BoardCardsMessageType.TOGGLE_UPVOTE]({
          payload: { cardId: 'a', userId, isUpvoted },
        }),
      ),
    upvotedBy: () => result.current.cards.a.upvotedBy,
  }
}

describe('useSetUpvoted', () => {
  it('shows an upvote at once, and only once when it is heard back', async () => {
    const answer = Promise.withResolvers<Response>()
    globalThis.fetch = jest.fn(() => answer.promise)
    const { upvote, hear, upvotedBy } = setUp()

    await upvote(true)
    expect(upvotedBy()).toEqual(['ann', 'me'])
    expect(mockPublish).not.toHaveBeenCalled()
    const [url, init] = jest.mocked(globalThis.fetch).mock.lastCall ?? []
    expect(url).toBe('/api/card/upvote')
    expect(init?.body).toBe('{"cardId":"a","isUpvoted":true}')

    // Others go on meanwhile. What is late about their own waits.
    hear('ben')
    hear('me', false)
    expect(upvotedBy()).toEqual(['ann', 'me', 'ben'])

    await act(async () =>
      answer.resolve({ ok: true, json: async () => ({}) } as Response),
    )
    const payload = { cardId: 'a', userId: 'me', isUpvoted: true }
    expect(mockPublish).toHaveBeenCalledWith({
      data: { type: BoardCardsMessageType.TOGGLE_UPVOTE, payload },
    })
    hear('me', true)
    expect(upvotedBy().toSorted()).toEqual(['ann', 'ben', 'me'])
  })

  it('goes back to what the board has if it could not be saved', async () => {
    const answer = Promise.withResolvers<Response>()
    globalThis.fetch = jest.fn(() => answer.promise)
    const { upvote, hear, upvotedBy } = setUp()

    await upvote(true)
    // This person gave it one in another tab, from before `isUpvoted`.
    hear('me')
    await upvote(false)
    await act(async () => answer.reject(new Error('offline')))

    expect(upvotedBy()).toEqual(['ann', 'me'])
    expect(mockPublish).not.toHaveBeenCalled()
  })
})
