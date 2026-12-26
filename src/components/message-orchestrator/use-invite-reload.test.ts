import { renderHook } from '@test-utils'
import { useInviteReload } from './use-invite-reload'

let mockMayCopy: boolean
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardPermissions: () => ({
    userPermissions: { 'private.copyLink': mockMayCopy },
  }),
}))

const reload = jest.fn()
const renderFor = (mayCopy: boolean) => {
  mockMayCopy = mayCopy
  return renderHook(() => useInviteReload(reload))
}

describe('message-orchestrator/use-invite-reload', () => {
  it('does not ask for a new link if this person may not copy it', () => {
    const { result } = renderFor(false)

    result.current()

    expect(reload).not.toHaveBeenCalled()
  })

  it('gets the link when someone is made facilitator during the session', () => {
    const { rerender } = renderFor(false)

    mockMayCopy = true
    rerender()
    rerender()

    expect(reload).toHaveBeenCalledTimes(1)
  })
})
