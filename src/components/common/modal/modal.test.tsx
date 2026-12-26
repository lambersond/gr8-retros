import { useState } from 'react'
import { createPortal } from 'react-dom'
import { render, screen, useClick, useUser, within } from '@test-utils'
import { Dropdown } from '../dropdown'
import { Popover, usePopover } from '../popover'
import { Modal } from './modal'

describe('components/common/modal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    title: 'Modal Title',
  }

  it('should render the modal when isOpen is true', () => {
    const { getByText } = render(<Modal {...defaultProps}>Modal Content</Modal>)

    expect(getByText('Modal Title')).toBeInTheDocument()
    expect(getByText('Modal Content')).toBeInTheDocument()
  })

  it('should not render the modal when isOpen is false', () => {
    const { queryByText } = render(
      <Modal {...defaultProps} isOpen={false}>
        Modal Content
      </Modal>,
    )

    expect(queryByText('Modal Title')).not.toBeInTheDocument()
  })

  it.each([
    ['backdrop', () => screen.getByTestId('modal__backdrop')],
    // The close button is icon-only with no accessible name, so it is located
    // as the only button inside the modal.
    [
      'close button',
      () => within(screen.getByTestId('modal')).getByRole('button'),
    ],
  ])('calls onClose when the %s is clicked', async (_, getTarget) => {
    const onCloseMock = jest.fn()
    const click = useClick(
      <Modal {...defaultProps} onClose={onCloseMock}>
        Modal Content
      </Modal>,
    )

    await click(getTarget())

    expect(onCloseMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the dialog', undefined],
    ['a field that asks for it', 'Name'],
  ])('moves the focus to %s, and back when it closes', async (_, label) => {
    function Page() {
      const [isOpen, setIsOpen] = useState(false)
      return (
        <>
          <button onClick={() => setIsOpen(true)}>Open</button>
          <Modal
            {...defaultProps}
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
          >
            {label && <input autoFocus aria-label={label} />}
          </Modal>
        </>
      )
    }
    const { user } = useUser(<Page />)

    await user.click(screen.getByText('Open'))
    const dialog = screen.getByRole('dialog', { name: 'Modal Title' })
    expect(label ? screen.getByLabelText(label) : dialog).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Open')).toHaveFocus()
  })

  it('takes the focus from a menu it was opened from, and gives it back', async () => {
    function MenuItem({ onClick }: Readonly<{ onClick: () => void }>) {
      const { setOpen } = usePopover()
      return (
        <button
          onClick={() => {
            setOpen(false)
            onClick()
          }}
        >
          Item
        </button>
      )
    }
    function Page() {
      const [isOpen, setIsOpen] = useState(false)
      return (
        <>
          <Popover
            asChild
            content={<MenuItem onClick={() => setIsOpen(true)} />}
          >
            <button>Menu</button>
          </Popover>
          <Modal
            {...defaultProps}
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
          >
            Modal Content
          </Modal>
        </>
      )
    }
    const { user } = useUser(<Page />)

    await user.click(screen.getByText('Menu'))
    await user.click(screen.getByText('Item'))
    expect(screen.getByRole('dialog', { name: 'Modal Title' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.getByText('Menu')).toHaveFocus()
  })

  it('leaves Escape to what is on top of it', async () => {
    const onClose = jest.fn()
    const { user } = useUser(
      <Modal {...defaultProps} onClose={onClose}>
        <Dropdown options={[{ id: 1, label: 'One' }]} onSelect={jest.fn()} />
        {createPortal(<button>In a pop-up</button>, document.body)}
      </Modal>,
    )

    await user.click(screen.getByTestId('Dropdown__button'))
    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('Dropdown__option-1')).not.toBeInTheDocument()
    screen.getByText('In a pop-up').focus()
    await user.keyboard('{Escape}')

    expect(onClose).not.toHaveBeenCalled()
  })
})
