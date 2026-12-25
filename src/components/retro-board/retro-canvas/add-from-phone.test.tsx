import { screen, useUser } from '@test-utils'
import { AddFromPhone } from './add-from-phone'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'

let mockPrivate: object
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => '100% Sprint' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ settings: { private: mockPrivate } }),
}))
jest.mock('@/utils/copy-text-to-clipboard')

const setUp = async (isPrivate: boolean, hasOpenAccess: boolean) => {
  mockPrivate = {
    enabled: isPrivate,
    subsettings: { openAccess: { enabled: hasOpenAccess } },
  }
  const { user } = useUser(<AddFromPhone />)
  const button = screen.getByRole('button', { name: 'Add from phone' })
  await user.click(button)
  return { user, button }
}

describe('AddFromPhone', () => {
  it('shows a code and the address of the page to add notes on', async () => {
    const { user, button } = await setUp(false, false)

    expect(screen.getByRole('img')).toBeInTheDocument()
    expect(
      screen.getByText('localhost/retro/100%25%20Sprint/notes'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(copyTextToClipboard).toHaveBeenCalledWith(
      'http://localhost/retro/100%25%20Sprint/notes',
    )

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })

  it.each([
    ['a public board', false, false, false],
    ['a private board that lets guests in', true, true, false],
    ['a private board', true, false, true],
  ])('says who can use it on %s', async (_, isPrivate, hasAccess, isSaid) => {
    await setUp(isPrivate, hasAccess)

    expect(screen.queryAllByText(/Only members/)).toHaveLength(isSaid ? 1 : 0)
  })
})
