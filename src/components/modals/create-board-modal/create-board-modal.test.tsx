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

const mockPush = jest.fn()
jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: jest.fn() }),
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

const submit = async (
  response: { status?: number; responseData: object },
  {
    name = 'Sprint 12',
    onSubmit,
  }: { name?: string; onSubmit?: () => Promise<void> } = {},
) => {
  const fetchMock = mockManyFetch([
    { responseData: { available: true } },
    response,
  ])
  const { user } = useUser(<CreateBoardModal open onSubmit={onSubmit} />)

  await user.type(screen.getByLabelText('Board Name'), name)
  const button = screen.getByRole('button', { name: 'Create board' })
  await waitFor(() => expect(button).toBeEnabled())
  await user.click(button)

  return fetchMock
}

const create = async () => {
  const fetchMock = await submit({ responseData: { id: 'board-1' } })
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/retro/board-1'))

  return JSON.parse(fetchMock.mock.lastCall?.[1]?.body as string)
}

describe('components/modals/create-board-modal', () => {
  beforeEach(() => jest.clearAllMocks())

  it('takes nothing but a name, and goes to the board', async () => {
    await expect(create()).resolves.toEqual({ boardName: 'Sprint 12' })
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  // Unencoded, `#` leads to the board of whoever named theirs `Sprint `.
  it('goes to the board that was checked and made, whatever its name', async () => {
    const fetchMock = await submit(
      { responseData: { id: 'Sprint #12' } },
      { name: 'Sprint #12 ' },
    )

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/retro/Sprint%20%2312'),
    )
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/board/check?name=Sprint%20%2312',
      '/api/board',
    ])
    expect(JSON.parse(fetchMock.mock.lastCall?.[1]?.body as string)).toEqual({
      boardName: 'Sprint #12',
    })
  })

  it('stays busy until the page of the board is there', async () => {
    let showPage = jest.fn()
    mockPush.mockImplementationOnce(() =>
      startTransition(
        () => new Promise<void>(resolve => (showPage = jest.fn(resolve))),
      ),
    )
    await create()

    expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled()
    await act(async () => showPage())
    expect(screen.getByRole('button', { name: 'Create board' })).toBeEnabled()
  })

  it('stays open with the name when the board could not be created', async () => {
    await submit({ status: 401, responseData: {} })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByLabelText('Board Name')).toHaveValue('Sprint 12')
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('does not take you to a board you closed the form on', async () => {
    let finishCreating = jest.fn()
    const onSubmit = () =>
      new Promise<void>(resolve => (finishCreating = jest.fn(resolve)))
    await submit({ responseData: { id: 'board-1' } }, { onSubmit })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled(),
    )

    fireEvent.click(screen.getByTestId('modal__backdrop'))
    await act(async () => finishCreating())

    expect(mockPush).not.toHaveBeenCalled()
  })
})
