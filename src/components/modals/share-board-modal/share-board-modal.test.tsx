import { screen, useUser } from '@test-utils'
import { ShareBoardModal } from './share-board-modal'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'
import type { ShareBoardModalProps } from './types'

jest.mock('qrcode.react', () => ({
  QRCodeCanvas: ({ value }: { value: string }) => <p>Code for {value}</p>,
}))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: jest.fn() }),
}))
jest.mock('@/utils/copy-text-to-clipboard', () => ({
  copyTextToClipboard: jest.fn(),
}))

const copy = jest.mocked(copyTextToClipboard)
const setUp = (props: Partial<ShareBoardModalProps> = {}) =>
  useUser(
    <ShareBoardModal boardUrl='/board' isMembersOnly={false} {...props} />,
  )

describe('ShareBoardModal', () => {
  it('has the link one key away, and says whether it was copied', async () => {
    const { user } = setUp()
    expect(screen.getByText('Code for /board')).toBeInTheDocument()

    copy.mockResolvedValueOnce(true)
    await user.keyboard('{Enter}')
    expect(copy).toHaveBeenLastCalledWith('/board')
    expect(screen.getByRole('button', { name: 'Copied' })).toHaveFocus()

    copy.mockResolvedValueOnce(false)
    await user.keyboard('{Enter}')
    expect(screen.getByText(/didn’t allow/)).toBeInTheDocument()
  })

  it('starts with the invite link, and keeps it off the screen', async () => {
    const { user, container } = setUp({ inviteUrl: '/invite/secret' })

    await user.keyboard('{Enter}')

    expect(copy).toHaveBeenLastCalledWith('/invite/secret')
    expect(container.ownerDocument.body).not.toHaveTextContent('secret')
    expect(screen.getByText('Copy board link')).toBeInTheDocument()
  })

  it('has the page to add notes on for a canvas, and can stay beside it', async () => {
    const onShowPhonePanel = jest.fn()
    const { user } = setUp({ phoneUrl: '/board/notes', onShowPhonePanel })

    expect(screen.getByText('Code for /board/notes')).toBeInTheDocument()
    await user.click(screen.getByText('Keep it beside the canvas'))
    expect(onShowPhonePanel).toHaveBeenCalledTimes(1)
  })
})
