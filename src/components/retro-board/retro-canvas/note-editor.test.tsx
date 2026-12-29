import { screen, useUser } from '@test-utils'
import { NoteEditor } from './note-editor'

const setUp = (isHeld = false) => {
  const onSave = jest.fn()
  const onClose = jest.fn()
  const editor = (isHeld: boolean, content = 'Slow builds') => (
    <>
      <NoteEditor
        box={{ x: 0, y: 0, width: 216, height: 92 }}
        look={{ paper: '#fff', ink: '#000' }}
        content={content}
        isColorPicked={false}
        isHeld={isHeld}
        onSave={onSave}
        onChange={jest.fn()}
        onClose={onClose}
      />
      <button>Elsewhere</button>
    </>
  )
  const { rerender, ...view } = useUser(editor(isHeld))
  const letGo = () => rerender(editor(false))
  const changeElsewhere = () => rerender(editor(false, 'From my phone'))
  return {
    ...view,
    letGo,
    changeElsewhere,
    onSave,
    onClose,
    field: screen.getByRole('textbox'),
  }
}

describe('NoteEditor', () => {
  it('goes on after what the note says, and saves that on Enter', async () => {
    const { user, field, unmount, onSave, onClose } = setUp()

    expect(field).toHaveFocus()
    await user.keyboard(' again{Enter}')
    expect(onClose.mock.calls).toEqual([[true]])
    unmount()

    expect(onSave.mock.calls).toEqual([['Slow builds again']])
  })

  it('closes when it is left, and saves what was typed as it goes away', async () => {
    const { user, unmount, onSave, onClose } = setUp()

    await user.keyboard('!')
    await user.click(screen.getByText('Elsewhere'))
    expect(onClose.mock.calls).toEqual([[false]])
    unmount()

    expect(onSave.mock.calls).toEqual([['Slow builds!']])
  })

  it.each([
    ['after Escape', '!{Escape}'],
    ['when nothing is left of it', '{Control>}a{/Control}{Backspace}{Enter}'],
    ['when it says the same', '!{Backspace}{Enter}'],
  ])('leaves the note as it was %s', async (_, keys) => {
    const { user, unmount, onSave, onClose } = setUp()

    await user.keyboard(keys)
    expect(onClose.mock.calls).toEqual([[true]])
    unmount()

    expect(onSave).not.toHaveBeenCalled()
  })

  it('leaves alone what the note was changed to elsewhere', async () => {
    const { user, changeElsewhere, unmount, onSave } = setUp()

    changeElsewhere()
    await user.keyboard('{Enter}')
    unmount()

    expect(onSave).not.toHaveBeenCalled()
  })

  it('stays open while the note is too long, and else saves what fits', async () => {
    const { user, unmount, onSave, onClose } = setUp()

    await user.paste(` ${'x'.repeat(240)} and more`)
    await user.keyboard('{Enter}')
    await user.click(screen.getByText('Elsewhere'))

    expect(screen.getByRole('alert')).toHaveTextContent('261 of 255')
    expect(onClose).not.toHaveBeenCalled()

    // Everyone goes to the columns.
    unmount()
    expect(onSave.mock.calls).toEqual([[`Slow builds ${'x'.repeat(240)}`]])
  })

  it('waits for the finger to be lifted before it takes the focus', () => {
    const { field, letGo } = setUp(true)
    expect(field).not.toHaveFocus()

    letGo()

    expect(field).toHaveFocus()
  })
})
