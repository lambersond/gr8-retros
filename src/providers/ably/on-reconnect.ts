import type { ConnectionState, ConnectionStateChange, Realtime } from 'ably'

const LOST_STATES = new Set<ConnectionState>([
  'disconnected',
  'suspended',
  'closed',
  'failed',
])

type Connection = Pick<Realtime['connection'], 'on' | 'off'>

/**
 * Calls back when there may be news that never reached this tab: each time the
 * connection is up again after it was lost, and at once when it failed, as this
 * person may have lost their access. Ably says it is connecting in between, so
 * going by the state before `connected` alone never notices. Returns how to
 * stop.
 */
export function onReconnect(connection: Connection, callback: () => void) {
  let isLost = false
  const handleChange = ({ current }: ConnectionStateChange) => {
    if (LOST_STATES.has(current)) isLost = true
    const isBack = current === 'connected' && isLost
    if (isBack) isLost = false
    if (isBack || current === 'failed') callback()
  }

  connection.on(handleChange)
  return () => connection.off(handleChange)
}
