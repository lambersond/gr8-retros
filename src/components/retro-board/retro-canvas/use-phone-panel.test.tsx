import { screen, useUser } from '@test-utils'
import { usePhonePanel } from './use-phone-panel'

const Panel = ({ onToggle }: { onToggle: () => void }) => {
  const { buttonRef, isOpen, toggle, close } = usePhonePanel(onToggle)
  return (
    <>
      <button ref={buttonRef} onClick={toggle}>
        Add from phone
      </button>
      {isOpen && <button onClick={close}>Close</button>}
    </>
  )
}

describe('usePhonePanel', () => {
  it('opens before the canvas is measured, and closes back to its button', async () => {
    const onToggle = jest.fn(() =>
      expect(screen.getByText('Close')).toBeInTheDocument(),
    )
    const { user } = useUser(<Panel onToggle={onToggle} />)

    await user.click(screen.getByText('Add from phone'))
    expect(onToggle).toHaveBeenCalledTimes(1)
    await user.click(screen.getByText('Close'))

    expect(screen.queryByText('Close')).not.toBeInTheDocument()
    expect(screen.getByText('Add from phone')).toHaveFocus()
  })
})
