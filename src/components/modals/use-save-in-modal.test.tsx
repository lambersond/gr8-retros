import {
  act,
  renderWithModalProvider,
  screen,
  userEvent,
  waitFor,
} from '@test-utils'
import { useModals } from '@/hooks/use-modals'
import { reportIssue } from '@/utils/telemetry'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('@/modals', () => {
  const { CreateCardGroupModal } = jest.requireActual(
    './create-card-group-modal',
  )
  const { UpsertActionItemModal } = jest.requireActual(
    './upsert-action-item-modal',
  )
  const { UpsertContentModal } = jest.requireActual('./upsert-content-modal')
  return {
    MODALS: { CreateCardGroupModal, UpsertActionItemModal, UpsertContentModal },
  }
})

const user = userEvent.setup()
const field = () => screen.getAllByRole('textbox')[0]

// The real provider and modal, opened the way the board does it.
const openModal = async (
  modal:
    'CreateCardGroupModal' | 'UpsertActionItemModal' | 'UpsertContentModal',
  onSubmit: () => Promise<unknown>,
) => {
  let open: VoidFunction = jest.fn()
  function Opener() {
    const modals = useModals()
    open = () => modals.openModal(modal, { title: 'Add', onSubmit })
    return <></>
  }
  renderWithModalProvider(<Opener />)
  await act(async () => open())
  return () => act(async () => open())
}

describe('components/modals/use-save-in-modal', () => {
  it.each([
    ['UpsertContentModal' as const, 'Nice work'],
    ['CreateCardGroupModal' as const, 'Nice work'],
    [
      'UpsertActionItemModal' as const,
      expect.objectContaining({ content: 'Nice work' }),
    ],
  ])('%s keeps what was typed until it is saved', async (modal, data) => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({})
    await openModal(modal, onSubmit)

    await user.type(field(), 'Nice work{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save. Try again.",
    )
    expect(field()).toHaveValue('Nice work')
    expect(reportIssue).toHaveBeenCalledWith('save_failed', {
      source: modal,
    })

    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(screen.queryByTestId('modal')).not.toBeInTheDocument(),
    )
    expect(onSubmit.mock.calls).toEqual([[data], [data]])
  })

  it.each([
    ['works out', true],
    ['fails', false],
  ])(
    'saves once, and leaves the next modal alone when it %s',
    async (_, isSaved) => {
      let finish: VoidFunction = jest.fn()
      const onSubmit = jest.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            finish = isSaved ? resolve : reject
          }),
      )
      const openAgain = await openModal('UpsertContentModal', onSubmit)

      await user.type(field(), 'First{Enter}{Enter}')
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(
        screen.getByRole('button', { name: 'Saving…' }),
      ).toBeInTheDocument()

      await user.click(screen.getByTestId('modal__backdrop'))
      await openAgain()
      await user.type(field(), 'Second')
      await act(async () => finish())

      expect(field()).toHaveValue('Second')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    },
  )
})
