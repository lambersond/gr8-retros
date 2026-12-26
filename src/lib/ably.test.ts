/**
 * @jest-environment node
 */
import { publishMessageToChannel } from './ably'

const mockPublish = jest.fn()
jest.mock('ably', () => ({
  Rest: class {
    channels = {
      get: (name: string) => ({ publish: () => mockPublish(name) }),
    }
  },
}))

describe('lib/ably', () => {
  it.each([
    ['Sprint 12', 1],
    ['access-requests:me', 1],
    // Ably reads the front as options, not as part of the name.
    ['[?rewind=1]Sprint 12', 0],
  ])('sends what happens on "%s" only to that board', async (name, times) => {
    await publishMessageToChannel(name, {})

    expect(mockPublish).toHaveBeenCalledTimes(times)
  })
})
