import { act, fireEvent, screen, useUser } from '@test-utils'
import { NoteComposer } from './note-composer'

jest.mock('emoji-picker-react', () => ({
  __esModule: true,
  default: () => <input aria-label='Search' autoFocus />,
}))

const setUp = () => {
  const onAdd = jest.fn()
  const onClose = jest.fn()
  const onPickColor = jest.fn()
  const toolsSlot = document.createElement('div')
  document.body.append(toolsSlot)
  const at = (x: number) => (
    <>
      <NoteComposer
        box={{ x, y: 0, width: 216, height: 56 }}
        isAnonymous={false}
        look={{ paper: '#fff', ink: '#000' }}
        toolsSlot={toolsSlot}
        isColorPicked={false}
        onPickColor={onPickColor}
        onAdd={onAdd}
        onResize={jest.fn()}
        onClose={onClose}
      />
      <button>Elsewhere</button>
    </>
  )
  const { user, rerender, ...view } = useUser(at(0))
  const move = () => rerender(at(100))
  return {
    user,
    move,
    ...view,
    onAdd,
    onClose,
    onPickColor,
    field: screen.getByRole('textbox'),
  }
}

const LONG = `${'x'.repeat(200)} ${'y'.repeat(200)}`

describe('NoteComposer', () => {
  it('adds a note on Enter and is ready for the next one', async () => {
    const { user, field, onAdd, onClose } = setUp()

    expect(field).toHaveFocus()
    await user.keyboard('Slow{Shift>}{Enter}{/Shift}builds {Enter}')
    expect(onAdd).toHaveBeenLastCalledWith(['Slow\nbuilds'])
    expect(field).toHaveFocus()
    expect(field).toHaveValue('')

    await user.keyboard('Flaky tests{Enter}{Enter}')
    expect(onAdd).toHaveBeenLastCalledWith(['Flaky tests'])
    expect(onAdd).toHaveBeenCalledTimes(2)
    expect(onClose.mock.calls).toEqual([[undefined]])
  })

  it('adds what was typed when it is left, but not on Escape', async () => {
    const { user, field, onClose } = setUp()

    await user.keyboard('Kept')
    await user.click(screen.getByText('Elsewhere'))
    expect(onClose).toHaveBeenLastCalledWith('Kept')

    await user.type(field, ', not')
    await user.keyboard('{Escape}')
    expect(onClose.mock.lastCall).toEqual([undefined])
    expect(field).toHaveValue('')
  })

  it('is still left as usual once the emoji picker was opened and closed', async () => {
    const { user, onClose } = setUp()

    await user.keyboard('Slow')
    const smiley = screen.getByRole('button', { name: 'Insert emoji' })
    await user.click(smiley)
    await user.click(await screen.findByRole('textbox', { name: 'Search' }))
    await user.click(smiley)
    expect(smiley).toHaveFocus()
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByText('Elsewhere'))
    expect(onClose).toHaveBeenLastCalledWith('Slow')
  })

  it('stays open while its color is picked, by mouse or by keyboard', async () => {
    const { user, field, onClose, onPickColor } = setUp()

    await user.keyboard('Slow')
    await user.click(screen.getByRole('button', { name: 'blue' }))
    expect(field).toHaveFocus()
    act(() => screen.getByRole('button', { name: 'pink' }).focus())
    await user.keyboard('{Enter} builds')

    expect(onPickColor.mock.calls).toEqual([['blue'], ['pink']])
    expect(field).toHaveValue('Slow builds')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('puts in the emoji of a shortcode, and only then adds the note', async () => {
    const { user, field, onAdd } = setUp()

    await user.keyboard('Shipped :pizza')
    await screen.findByText(/:pizza:/)
    await user.keyboard('{Enter}')
    expect(field).toHaveValue('Shipped 🍕')
    expect(onAdd).not.toHaveBeenCalled()

    await user.keyboard('{Enter}')
    expect(onAdd).toHaveBeenCalledWith(['Shipped 🍕'])
  })

  it('takes the focus back when it is opened somewhere else', async () => {
    const { user, field, move } = setUp()

    await user.click(screen.getByText('Elsewhere'))
    expect(field).not.toHaveFocus()
    move()

    expect(field).toHaveFocus()
  })

  it.each([
    ['what was typed', 'Kept', ['Kept']],
    ['a note that is too long, in parts', LONG, LONG.split(' ')],
  ])('adds %s when the canvas goes away', async (_, text, notes) => {
    const { user, unmount, onAdd } = setUp()

    await user.paste(text)
    unmount()

    expect(onAdd.mock.calls).toEqual([[notes]])
  })

  it('makes a note for each line of a pasted list, unless one was begun', async () => {
    const { user, field, onAdd } = setUp()

    await user.paste('- one\n- two')
    expect(onAdd).toHaveBeenCalledWith(['one', 'two'])

    await user.keyboard('See ')
    await user.paste('one\ntwo')
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(field).toHaveValue('See one\ntwo')
  })

  it('says what can be pasted when it is too much', async () => {
    const { user, field, onAdd } = setUp()

    await user.paste('x\n'.repeat(51))

    expect(screen.getByRole('alert')).toHaveTextContent('Up to 50 lines')
    expect(onAdd).not.toHaveBeenCalled()
    expect(field).toHaveValue('')

    await user.paste('x\n'.repeat(50))
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says so when a note is too long, and keeps it', async () => {
    const { user, field, onAdd, onClose } = setUp()

    fireEvent.change(field, { target: { value: 'x'.repeat(256) } })
    await user.keyboard('{Enter}')
    await user.click(screen.getByText('Elsewhere'))

    expect(screen.getByRole('alert')).toHaveTextContent('256 of 255')
    expect(onAdd).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})
