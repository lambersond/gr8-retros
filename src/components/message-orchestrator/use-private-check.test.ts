import { act, renderHook } from '@test-utils'
import { usePrivateCheck } from './use-private-check'

const PUBLIC = { enabled: false, isOpen: false }
const MEMBERS_ONLY = { enabled: true, isOpen: false }
const OPEN_TO_GUESTS = { enabled: true, isOpen: true }

let mockPrivate: { enabled: boolean; isOpen: boolean }
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    settings: {
      private: {
        enabled: mockPrivate.enabled,
        subsettings: { openAccess: { enabled: mockPrivate.isOpen } },
      },
    },
  }),
}))

describe('message-orchestrator/use-private-check', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it.each([
    ['is made private', [PUBLIC, MEMBERS_ONLY], 1],
    ['is closed to guests', [OPEN_TO_GUESTS, MEMBERS_ONLY], 1],
    ['is private and stays open to them', [PUBLIC, OPEN_TO_GUESTS], 0],
    ['is open to them just after', [PUBLIC, MEMBERS_ONLY, OPEN_TO_GUESTS], 0],
    ['is made private by mistake', [PUBLIC, MEMBERS_ONLY, PUBLIC], 0],
    ['was private already', [MEMBERS_ONLY, MEMBERS_ONLY], 0],
  ])('checks who may stay when a board %s', (_, [first, ...changes], times) => {
    const reload = jest.fn(async () => {})
    mockPrivate = first
    const { rerender } = renderHook(() => usePrivateCheck(reload))
    act(() => jest.advanceTimersByTime(60_000))

    for (const change of changes) {
      mockPrivate = change
      rerender()
      act(() => jest.advanceTimersByTime(9000))
      expect(reload).not.toHaveBeenCalled()
    }
    act(() => jest.advanceTimersByTime(60_000))

    expect(reload).toHaveBeenCalledTimes(times)
  })
})
