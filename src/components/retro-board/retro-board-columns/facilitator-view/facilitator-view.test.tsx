import { mockFetch, screen, useUser, waitFor, within } from '@test-utils'
import { FacilitatorView } from './facilitator-view'
import { BoardCardsMessageType } from '@/providers/retro-board/cards'
import type { Card } from '@/types'

const mockPublish = jest.fn()

const mockCard = {
  id: 'card-1',
  content: 'Deploys are slow',
  column: 'WENT_WELL',
  isDiscussed: false,
  upvotedBy: [],
  createdAt: new Date('2026-01-01'),
} as unknown as Card

jest.mock('@/providers/retro-board/cards', () => {
  const enums = jest.requireActual('@/providers/retro-board/cards/enums')
  return {
    ...enums,
    useBoardCards: () => ({
      cards: { [mockCard.id]: mockCard },
      groups: {},
      filter: enums.BoardCardsFilterOptions.ALL,
      sort: enums.BoardCardsSortOptions.NONE,
    }),
  }
})

jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockPublish }),
}))

jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({ boardControls: { facilitatorMode: { skippedIds: [] } } }),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ updateBoardControls: jest.fn(), endFacilitation: jest.fn() }),
}))

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board' }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: jest.fn() }),
}))
jest.mock('@/providers/comments-sidebar', () => ({
  useCommentsSidebarActions: () => ({
    openSidebar: jest.fn(),
    openGroupSidebar: jest.fn(),
  }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardMembers: () => [],
}))
jest.mock('@/components/column-badge', () => ({ useColumnMap: () => ({}) }))
jest.mock('@/server/card-group/card-group-service', () => ({}))

// The card's own rendering has nothing to do with the action bar.
jest.mock('./top-card', () => ({
  TopCard: ({ item }: { item: { data: Card } }) => item.data.content,
}))

describe('components/retro-board/retro-board-columns/facilitator-view', () => {
  beforeAll(() => {
    // jsdom has no scrolling; each new top item scrolls the view back up.
    Element.prototype.scrollTo = jest.fn()
  })

  beforeEach(() => {
    mockFetch()
  })

  it('leads the discussion actions with Mark Discussed, which marks the card', async () => {
    const { user } = useUser(<FacilitatorView />)

    const actions = within(
      screen.getByRole('group', { name: 'Discussion actions' }),
    ).getAllByRole('button')
    expect(actions[0]).toHaveAccessibleName('Mark Discussed')
    expect(actions[0]).toHaveAccessibleDescription(
      'Mark discussed and move to the next card',
    )

    await user.click(actions[0])

    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/card/discussed',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ cardId: mockCard.id, isDiscussed: true }),
      }),
    )
    await waitFor(() =>
      expect(mockPublish).toHaveBeenCalledWith({
        data: {
          type: BoardCardsMessageType.UPDATE_CARD,
          payload: { cardId: mockCard.id, patch: { isDiscussed: true } },
        },
      }),
    )
  })
})
