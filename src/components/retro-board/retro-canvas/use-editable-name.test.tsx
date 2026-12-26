import { StrictMode } from 'react'
import { screen, useUser } from '@test-utils'
import { useEditableName } from './use-editable-name'

const onSave = jest.fn()

function Name({ name = 'Builds' }: Readonly<{ name?: string }>) {
  const { draft, edit, change, finish, cancel } = useEditableName(name, onSave)
  if (draft === undefined) return <button onClick={edit}>{name}</button>
  return (
    <input
      autoFocus
      value={draft}
      onChange={e => change(e.target.value)}
      onBlur={finish}
      onKeyDown={e => {
        if (e.key === 'Enter') finish()
        if (e.key === 'Escape') cancel()
      }}
    />
  )
}

async function type(text: string) {
  const view = useUser(<Name />, { wrapper: StrictMode })
  await view.user.click(screen.getByRole('button'))
  await view.user.clear(screen.getByRole('textbox'))
  if (text) await view.user.type(screen.getByRole('textbox'), text)
  return view
}

describe('use-editable-name', () => {
  it.each([
    ['Enter', (v: any) => v.user.keyboard('{Enter}')],
    ['clicking away', (v: any) => v.user.click(document.body)],
    ['the session moving on', (v: any) => v.unmount()],
  ])('saves what was typed, once, on %s', async (_, leave) => {
    const view = await type(' Slow builds ')
    await leave(view)
    view.unmount()
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Slow builds')
  })
  it.each([
    ['Escape', 'Other{Escape}'],
    ['a blank name', '  '],
    ['the same name', 'Builds'],
  ])('saves nothing after %s', async (_, text) => {
    const view = await type(text)
    view.unmount()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('keeps a name given by someone else while the field was only open', async () => {
    const { user, rerender } = useUser(<Name />)
    await user.click(screen.getByRole('button'))
    rerender(<Name name='Slow reviews' />)
    await user.click(document.body)
    expect(onSave).not.toHaveBeenCalled()
  })
})
