import { act, renderHook } from '@test-utils'
import { useCheckOnArrival } from './use-check-on-arrival'

describe('message-orchestrator/use-check-on-arrival', () => {
  it('loads the board again, once, when it is listening', async () => {
    const attached = Promise.withResolvers<never>()
    const channel = { whenState: () => attached.promise }
    const reload = jest.fn(async () => {})
    const { rerender } = renderHook(() =>
      useCheckOnArrival(channel, () => reload()),
    )
    expect(reload).not.toHaveBeenCalled()

    await act(async () => attached.resolve({} as never))
    rerender()

    expect(reload).toHaveBeenCalledTimes(1)
  })
})
