import { renderHook } from '@test-utils'
import { useBoardSettingsActions } from './use-board-settings-actions'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'

const mockPublish = jest.fn()
const mockDispatch = jest.fn()
jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: mockPublish }),
}))
jest.mock('./use-board-settings', () => ({
  useBoardSettings: () => ({ boardId: 'board-1', id: 'settings-1' }),
}))
jest.mock('./use-board-settings-dispatcher', () => ({
  useBoardSettingsDispatcher: () => ({ dispatch: mockDispatch }),
}))
jest.mock('@/providers/board-memberships', () => ({
  useBoardMemberships: () => ({}),
}))
jest.mock('@/utils/copy-text-to-clipboard')

describe('useBoardSettingsActions', () => {
  it('copies and shows a new invite link, and only tells the others there is one', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'secret' }),
    })
    const { result } = renderHook(() => useBoardSettingsActions())

    await result.current.createInvitationLink()

    expect(copyTextToClipboard).toHaveBeenCalledWith(
      `${globalThis.location.origin}/invite/secret`,
    )
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'UPDATE_BOARD_SETTINGS',
      payload: { invite: { token: 'secret' } },
    })
    expect(mockPublish).toHaveBeenCalledWith({
      data: { type: 'CREATE_INVITATION_LINK' },
    })
  })
})
