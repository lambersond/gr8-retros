import { mockManyFetch, screen, useUser, waitFor } from '@test-utils'
import { CreateBoardModal } from './create-board-modal'
import { takeGuidedStartRequest } from '@/utils/guided-retros'

const mockPush = jest.fn()
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: jest.fn() }),
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

const create = async ({ isGuided }: { isGuided: boolean }) => {
  const fetchMock = mockManyFetch([
    { responseData: { available: true } },
    { responseData: { id: 'board-1' } },
  ])
  const { user } = useUser(<CreateBoardModal open guidedRetrosLeft={2} />)

  await user.type(screen.getByLabelText('Board Name'), 'Sprint 12')
  if (isGuided) await user.click(screen.getByRole('checkbox'))
  const submit = screen.getByRole('button', { name: 'Create board' })
  await waitFor(() => expect(submit).toBeEnabled())
  await user.click(submit)
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/retro/board-1'))

  return JSON.parse(fetchMock.mock.lastCall?.[1]?.body as string)
}

describe('components/modals/create-board-modal', () => {
  it.each([true, false])(
    'creates the board and asks it to start a guided retro: %s',
    async isGuided => {
      await expect(create({ isGuided })).resolves.toEqual({
        boardName: 'Sprint 12',
        isGuided,
      })
      expect(takeGuidedStartRequest('another-board')).toBe(false)
      expect(takeGuidedStartRequest('board-1')).toBe(isGuided)
    },
  )
})
