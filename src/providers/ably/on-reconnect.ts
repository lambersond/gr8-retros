import type { ConnectionState, ConnectionStateChange, Realtime } from 'ably'

const LOST_STATES = new Set<ConnectionState>([
  'disconnected',
  'suspended',
  'closed',
])

type Connection = Pick<Realtime['connection'], 'on' | 'off'>

/**
 * Calls back each time the connection is up again after it was lost. Ably says
 * it is connecting in between, so going by the state before `connected` alone
 * never notices. Returns how to stop.
 */
export function onReconnect(connection: Connection, callback: () => void) {
  let isLost = false
  const handleChange = ({ current }: ConnectionStateChange) => {
    if (LOST_STATES.has(current)) isLost = true
    if (current !== 'connected' || !isLost) return
    isLost = false
    callback()
  }

  connection.on(handleChange)
  return () => connection.off(handleChange)
}
