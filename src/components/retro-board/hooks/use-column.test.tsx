import { act, renderHook } from '@test-utils'
import { useColumn } from './use-column'
import { mockFetch } from '@/utils/test-utils-node'

const mockPublish = jest.fn()
const mockOpenModal = jest.fn()

jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockPublish }),
}))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
}))
jest.mock('@/providers/retro-board/cards', () => ({
  useColumnItems: () => [],
}))

const addCard = async () => {
  const { result } = renderHook(() => useColumn('GOOD', 'Went well'))
  result.current.handleAddCard()
  await act(async () => mockOpenModal.mock.lastCall[1].onSubmit('Nice work'))
}

describe('components/retro-board/hooks/use-column', () => {
  it('shares a saved card with the board', async () => {
    mockFetch({ responseData: { id: 'card-1' } })

    await addCard()

    expect(mockPublish).toHaveBeenCalledWith({
      data: { type: 'ADD_CARD', payload: { id: 'card-1' } },
    })
  })

  it('tells the modal about a refusal instead of sharing it as a card', async () => {
    mockFetch({ status: 401, responseData: { error: 'Unauthorized' } })

    await expect(addCard()).rejects.toThrow('401')

    expect(mockPublish).not.toHaveBeenCalled()
  })
})
