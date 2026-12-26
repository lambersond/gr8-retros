import { act, renderHook } from '@testing-library/react'
import { useLiveObjectsRoot } from './use-live-objects-root'

const root = {}
const mockGet = jest.fn(async () => root)
let attach: () => void
const mockAttached = new Promise<void>(resolve => {
  attach = resolve
})
const mockAbly = {
  channels: {
    get: () => ({ whenState: () => mockAttached, object: { get: mockGet } }),
  },
}
jest.mock('ably/react', () => ({ useAbly: () => mockAbly }))

describe('hooks/use-live-objects-root', () => {
  it('does not ask for it before the channel is there', async () => {
    const { result } = renderHook(() => useLiveObjectsRoot('board-1'))
    await act(async () => {})
    expect(mockGet).not.toHaveBeenCalled()

    await act(async () => attach())

    expect(result.current.root).toBe(root)
  })
})
