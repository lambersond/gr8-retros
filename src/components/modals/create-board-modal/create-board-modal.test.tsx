import { startTransition } from 'react'
import {
  act,
  fireEvent,
  mockManyFetch,
  screen,
  useUser,
  waitFor,
} from '@test-utils'
import { CreateBoardModal } from './create-board-modal'
import { takeGuidedStartRequest } from '@/utils/guided-retros'

const mockPush = jest.fn()
jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: jest.fn() }),
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

const submit = async (
  type: string,
  response: { status?: number; responseData: object },
  onSubmit?: () => Promise<void>,
) => {
  const fetchMock = mockManyFetch([
    { responseData: { available: true } },
    response,
  ])
  const { user } = useUser(
    <CreateBoardModal
      open
      guidedRetrosLeft={2}
      includesCanvas
      onSubmit={onSubmit}
    />,
  )

  await user.type(screen.getByLabelText('Board Name'), 'Sprint 12')
  await user.click(screen.getByRole('radio', { name: type }))
  const button = screen.getByRole('button', { name: 'Create board' })
  await waitFor(() => expect(button).toBeEnabled())
  await user.click(button)

  return fetchMock
}

const create = async (type: string) => {
  const fetchMock = await submit(type, { responseData: { id: 'board-1' } })
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/retro/board-1'))

  return JSON.parse(fetchMock.mock.lastCall?.[1]?.body as string)
}

describe('components/modals/create-board-modal', () => {
  beforeEach(() => jest.clearAllMocks())

  it.each([
    ['Standard board', { isGuided: false, isCanvas: false }],
    ['Guided retro', { isGuided: true, isCanvas: false }],
    ['Canvas', { isGuided: false, isCanvas: true }],
  ])(
    'creates a %s, and starts it if it is guided',
    async (type, { isGuided, isCanvas }) => {
      await expect(create(type)).resolves.toEqual({
        boardName: 'Sprint 12',
        isCanvas,
      })
      expect(takeGuidedStartRequest('another-board')).toBe(false)
      expect(takeGuidedStartRequest('board-1')).toBe(isGuided)
    },
  )

  it('stays busy until the page of the board is there', async () => {
    let showPage = jest.fn()
    mockPush.mockImplementationOnce(() =>
      startTransition(
        () => new Promise<void>(resolve => (showPage = jest.fn(resolve))),
      ),
    )
    await create('Standard board')

    expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled()
    await act(async () => showPage())
    expect(screen.getByRole('button', { name: 'Create board' })).toBeEnabled()
  })

  it('stays open with the name when the board could not be created', async () => {
    await submit('Standard board', { status: 401, responseData: {} })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByLabelText('Board Name')).toHaveValue('Sprint 12')
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('does not take you to a board you closed the form on', async () => {
    let finishCreating = jest.fn()
    const onSubmit = () =>
      new Promise<void>(resolve => (finishCreating = jest.fn(resolve)))
    await submit(
      'Standard board',
      { responseData: { id: 'board-1' } },
      onSubmit,
    )
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled(),
    )

    fireEvent.click(screen.getByTestId('modal__backdrop'))
    await act(async () => finishCreating())

    expect(mockPush).not.toHaveBeenCalled()
  })
})
