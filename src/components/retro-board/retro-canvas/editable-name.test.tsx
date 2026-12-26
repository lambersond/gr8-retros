import { screen, useUser } from '@test-utils'
import { EditableName } from './editable-name'

describe('editable-name', () => {
  it.each([
    ['Escape', 'Other{Escape}'],
    ['Enter on a blank name', '{Enter}'],
    ['Enter on a new name', 'Pipeline{Enter}'],
  ])('closes the field and goes back to the name on %s', async (_, keys) => {
    const { user } = useUser(
      <EditableName
        name='Builds'
        label='Group name'
        maxLength={64}
        className=''
        onRename={async () => {}}
      />,
    )
    await user.click(screen.getByRole('button'))
    await user.clear(screen.getByRole('textbox'))
    await user.keyboard(keys)

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveFocus()
  })
})
