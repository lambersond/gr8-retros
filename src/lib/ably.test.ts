/**
 * @jest-environment node
 */
import { publishMessageToChannel, publishMessageToRequester } from './ably'
import { boardChannel } from './channel-name'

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
    ['Sprint 12', 'Sprint 12'],
    // Ably reads the front as options for the channel of another board.
    ['[?rewind=1]Sprint 12', boardChannel('[?rewind=1]Sprint 12')],
    ['access-requests:me', boardChannel('access-requests:me')],
  ])('sends what happens on "%s" only to that board', async (id, channel) => {
    await publishMessageToChannel(id, {})

    expect(mockPublish).toHaveBeenCalledWith(channel)
  })

  it('tells someone what became of their request', async () => {
    await publishMessageToRequester('me', {})

    expect(mockPublish).toHaveBeenCalledWith('access-requests:me')
  })
})
