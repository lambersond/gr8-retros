import { renderHook } from '@test-utils'
import { BoardSettingsMessageType } from '../enums'
import { useBoardSettingsMessageHandlers } from './use-board-settings-message-manager'

const mockDispatch = jest.fn()
jest.mock('../provider', () => ({
  useBoardSettingsDispatch: () => mockDispatch,
}))
jest.mock('next/navigation', () => ({ useRouter: () => ({}) }))
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({}) }))
jest.mock('@/providers/board-memberships', () => ({
  useBoardMemberships: () => ({}),
}))

describe('useBoardSettingsMessageHandlers', () => {
  it('never switches between the canvas and the columns on old settings', () => {
    const type = BoardSettingsMessageType.UPDATE_BOARD_SETTINGS
    const { result } = renderHook(() => useBoardSettingsMessageHandlers())

    result.current[type]?.({
      payload: { isMusicEnabled: true, isCanvas: false },
    })

    expect(mockDispatch).toHaveBeenCalledWith({
      type,
      payload: { isMusicEnabled: true },
    })
  })
})
