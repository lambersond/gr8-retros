import { act, render, screen } from '@test-utils'
import { ModalProvider } from './modal-provider'
import { useModals } from '@/hooks/use-modals'

jest.mock('@/modals', () => ({
  MODALS: {
    ConfirmModal: ({ open }: { open: boolean }) => open && <p>Confirm</p>,
    SignInModal: ({ open }: { open: boolean }) => open && <p>Sign in</p>,
  },
}))

describe('ModalProvider', () => {
  it('puts the dialog that was opened last on top', () => {
    let modals: ReturnType<typeof useModals>
    function Page() {
      modals = useModals()
      return <></>
    }
    render(
      <ModalProvider>
        <Page />
      </ModalProvider>,
    )

    act(() => modals.openModal('ConfirmModal', {} as never))
    act(() => modals.closeModal('ConfirmModal'))
    act(() => modals.openModal('SignInModal', {} as never))
    act(() => modals.openModal('ConfirmModal', {} as never))

    expect(screen.getAllByText(/Confirm|Sign in/).at(-1)).toHaveTextContent(
      'Confirm',
    )
  })
})
