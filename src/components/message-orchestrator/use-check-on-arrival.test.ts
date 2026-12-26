import { act, renderHook } from '@test-utils'
import { useCheckOnArrival } from './use-check-on-arrival'

let mockIsCanvasEnabled: boolean
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    isCanvas: false,
    settings: { canvas: { enabled: mockIsCanvasEnabled } },
  }),
}))

describe('message-orchestrator/use-check-on-arrival', () => {
  it.each([
    ['a board that can switch to a canvas', true, false, 1],
    ['a board that was behind the sign-in screen', false, true, 1],
    ['no other board', false, false, 0],
  ])(
    'loads %s again once it is listening',
    async (_, canSwitch, hasWaited, times) => {
      mockIsCanvasEnabled = canSwitch
      const attached = Promise.withResolvers<never>()
      const channel = { whenState: () => attached.promise }
      const reload = jest.fn(async () => {})
      const { rerender } = renderHook(() =>
        useCheckOnArrival(channel, reload, hasWaited),
      )
      expect(reload).not.toHaveBeenCalled()

      await act(async () => attached.resolve({} as never))
      rerender()

      expect(reload).toHaveBeenCalledTimes(times)
    },
  )
})
