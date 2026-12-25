import { act, renderHook } from '@test-utils'
import { useCanvasCheck } from './use-canvas-check'

let mockIsCanvas: boolean
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ isCanvas: mockIsCanvas }),
}))

describe('message-orchestrator/use-canvas-check', () => {
  it.each([
    ['a canvas again, once it is listening', true, 1],
    ['nothing on a board with columns', false, 0],
  ])('loads %s', async (_, isCanvas, times) => {
    mockIsCanvas = isCanvas
    const attached = Promise.withResolvers<never>()
    const channel = { whenState: () => attached.promise }
    const reload = jest.fn(async () => {})
    const { rerender } = renderHook(() => useCanvasCheck(channel, reload))
    expect(reload).not.toHaveBeenCalled()

    await act(async () => attached.resolve({} as never))
    rerender()

    expect(reload).toHaveBeenCalledTimes(times)
  })
})
