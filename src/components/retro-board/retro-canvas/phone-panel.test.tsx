import { screen, useUser } from '@test-utils'
import { PhonePanel } from './phone-panel'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'

let mockPrivate: object
jest.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value }: { value: string }) => <p>Code for {value}</p>,
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => '100% Sprint' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ settings: { private: mockPrivate } }),
}))
jest.mock('@/utils/copy-text-to-clipboard')

const setUp = (isPrivate = false, hasOpenAccess = false) => {
  mockPrivate = {
    enabled: isPrivate,
    subsettings: { openAccess: { enabled: hasOpenAccess } },
  }
  return useUser(<PhonePanel id='panel' onClose={jest.fn()} />)
}

describe('PhonePanel', () => {
  it('has the page to add notes on as a code, as text and as a link', async () => {
    const { user } = setUp()
    const address = 'localhost/retro/100%25%20Sprint/notes'

    expect(screen.getByText(`Code for http://${address}`)).toBeInTheDocument()
    expect(screen.getByText(address)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(copyTextToClipboard).toHaveBeenCalledWith(`http://${address}`)
  })

  it.each([
    ['a public board', false, false, false],
    ['a private board that lets guests in', true, true, false],
    ['a private board', true, false, true],
  ])('says who can use it on %s', (_, isPrivate, hasAccess, isSaid) => {
    setUp(isPrivate, hasAccess)

    expect(screen.queryAllByText(/Only members/)).toHaveLength(isSaid ? 1 : 0)
  })
})
