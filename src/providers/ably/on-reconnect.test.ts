/**
 * @jest-environment node
 */
import { Realtime } from 'ably'
import { onReconnect } from './on-reconnect'

describe('providers/ably/on-reconnect', () => {
  // Ably's own emitter, going through the states in the order Ably does.
  it.each([
    ['the first connection', ['connecting', 'connected'], 0],
    [
      'losing it',
      ['connecting', 'connected', 'disconnected', 'connecting', 'connected'],
      1,
    ],
    [
      'being away for minutes',
      ['connected', 'disconnected', 'suspended', 'connecting', 'connected'],
      1,
    ],
    [
      'it was closed',
      ['connected', 'closing', 'closed', 'connecting', 'connected'],
      1,
    ],
    [
      'it was refused, and again once it is let in',
      ['connected', 'failed', 'connecting', 'connected'],
      2,
    ],
    [
      'a second connected after one loss',
      ['disconnected', 'connecting', 'connected', 'connected'],
      1,
    ],
  ])('after %s', (_, states, calls) => {
    const { connection } = new Realtime({ key: 'a.b:c', autoConnect: false })
    const callback = jest.fn()
    const stop = onReconnect(connection, callback)
    const goThrough = () => {
      for (const current of states) {
        const { emit } = connection as unknown as {
          emit: (event: string, change: { current: string }) => void
        }
        emit.call(connection, current, { current })
      }
    }

    goThrough()
    expect(callback).toHaveBeenCalledTimes(calls)

    stop()
    goThrough()
    expect(callback).toHaveBeenCalledTimes(calls)
  })
})
