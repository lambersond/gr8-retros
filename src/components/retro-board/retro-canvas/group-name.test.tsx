import { screen, useUser } from '@test-utils'
import { GroupName } from './group-name'

const mockRename = jest.fn()
jest.mock('@/providers/retro-board/cards', () => ({
  useGroupActions: () => ({ renameGroup: mockRename }),
}))

describe('group-name', () => {
  it.each([
    ['Escape', 'Other{Escape}'],
    ['Enter on a blank name', '{Enter}'],
    ['Enter on a new name', 'Pipeline{Enter}'],
  ])('closes the field and goes back to the name on %s', async (_, keys) => {
    const { user } = useUser(<GroupName groupId='g' name='Builds' />)
    await user.click(screen.getByRole('button'))
    await user.clear(screen.getByRole('textbox'))
    await user.keyboard(keys)

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveFocus()
  })
})
