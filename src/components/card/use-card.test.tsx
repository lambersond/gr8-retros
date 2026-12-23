import { screen, useUser } from '@test-utils'
import { CardAction } from './card-action'
import { useCard } from './use-card'

const mockSetDiscussed = jest.fn()

jest.mock('ably/react', () => ({ useChannel: () => ({ publish: jest.fn() }) }))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board' }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: jest.fn() }),
}))
jest.mock('@/providers/comments-sidebar', () => ({
  useCommentsSidebarActions: () => ({ openSidebar: jest.fn() }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardMembers: () => [],
}))
jest.mock('@/providers/retro-board/cards', () => ({
  BoardCardsMessageType: {},
  useSetDiscussed: () => mockSetDiscussed,
}))

function DiscussedAction() {
  const { handleDiscussed } = useCard({ cardId: 'card-1' })
  return <CardAction icon='' text='Discussed' onClick={handleDiscussed(true)} />
}

describe('components/card/use-card', () => {
  it('marks its card discussed once, even for a double-click', async () => {
    const { user } = useUser(<DiscussedAction />)

    await user.dblClick(screen.getByRole('button', { name: 'Discussed' }))

    expect(mockSetDiscussed.mock.calls).toEqual([[['card-1'], true]])
  })
})
