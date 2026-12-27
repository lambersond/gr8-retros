import { fireEvent, mockFetch, render, screen, useUser } from '@test-utils'
import { CardAction } from './card-action'
import { useCard } from './use-card'

const mockSetDiscussed = jest.fn()
const mockOpenModal = jest.fn()

jest.mock('ably/react', () => ({ useChannel: () => ({ publish: jest.fn() }) }))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board' }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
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
  useSetUpvoted: () => jest.fn(),
}))

function DiscussedAction() {
  const { handleDiscussed } = useCard({ cardId: 'card-1' })
  return <CardAction icon='' text='Discussed' onClick={handleDiscussed(true)} />
}

function SavingActions() {
  const actions = useCard({ cardId: 'card-1' })
  return (
    <>
      <button onClick={actions.handleEdit('Old text')}>Edit Card</button>
      <button onClick={actions.handleAddActionItem}>Add Action Item</button>
      <button onClick={actions.handleUpdateActionItem('item-1', 'Old text')}>
        Edit Action Item
      </button>
    </>
  )
}

describe('components/card/use-card', () => {
  it('marks its card discussed once, even for a double-click', async () => {
    const { user } = useUser(<DiscussedAction />)

    await user.dblClick(screen.getByRole('button', { name: 'Discussed' }))

    expect(mockSetDiscussed.mock.calls).toEqual([[['card-1'], true]])
  })

  it.each([
    ['Edit Card', 'New text'],
    ['Add Action Item', { content: 'New text' }],
    ['Edit Action Item', { content: 'New text' }],
  ])('tells the %s modal when the save was refused', async (title, data) => {
    mockFetch({ status: 403, responseData: { error: 'Forbidden' } })
    render(<SavingActions />)

    fireEvent.click(screen.getByRole('button', { name: title }))
    const [, props] = mockOpenModal.mock.lastCall

    expect(props.title).toBe(title)
    await expect(props.onSubmit(data)).rejects.toThrow('403')
  })
})
