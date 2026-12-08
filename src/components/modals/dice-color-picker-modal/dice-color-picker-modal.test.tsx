import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { DiceColorPickerModal } from './dice-color-picker-modal'

const mockCloseModal = jest.fn()
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: mockCloseModal }),
}))

function setup() {
  const callbacks = {
    onRoll: jest.fn(),
    onSkip: jest.fn(),
    onDismiss: jest.fn(),
  }
  render(<DiceColorPickerModal {...callbacks} />)
  return callbacks
}

describe('DiceColorPickerModal', () => {
  it.each([
    ['Cancel', () => screen.getByRole('button', { name: 'Cancel' })],
    ['the backdrop', () => screen.getByTestId('modal__backdrop')],
  ])('closing with %s dismisses without skipping', async (_, target) => {
    const { onDismiss, onSkip, onRoll } = setup()

    await userEvent.click(target())

    expect(mockCloseModal).toHaveBeenCalledWith('DiceColorPickerModal')
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onSkip).not.toHaveBeenCalled()
    expect(onRoll).not.toHaveBeenCalled()
  })

  it('skips explicitly', async () => {
    const { onDismiss, onSkip } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Skip' }))

    expect(onSkip).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('rolls with the chosen color once one is picked', async () => {
    const { onRoll } = setup()
    const roll = screen.getByRole('button', { name: 'Roll' })
    expect(roll).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Ocean' }))
    await userEvent.click(roll)

    expect(onRoll).toHaveBeenCalledWith('#2563eb')
  })
})
