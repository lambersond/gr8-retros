'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as Ably from 'ably'
import { LiveObjects } from 'ably/liveobjects'
import { AblyProvider as AProvider } from 'ably/react'
import PropTypes from 'prop-types'
import { AblyIdentityGuard } from './ably-identity-guard'
import { listenForLeaving } from './leaving'
import { onReconnect } from './on-reconnect'
import { getOrCreateAnonymousId } from '@/utils/anonymous-user'

export const ABLY_RECONNECTED_EVENT = 'ably:reconnected'

// Long enough to tell the others that this person left the board.
const CLOSE_DELAY_MS = 1000
const RETRY_DELAY_MS = 30_000

// Pages are drawn on the server too, where nothing would ever use or close the
// connection, or stop the timer LiveObjects starts for each channel.
const isBrowser = globalThis.window !== undefined

function createClient(boardId) {
  // The token request below names a guest's connection after this cookie, so it
  // has to exist first.
  if (isBrowser) {
    getOrCreateAnonymousId()
    listenForLeaving()
  }

  return new Ably.Realtime({
    authUrl: '/api/ably/token',
    // Encoded as in the address bar: the server decodes every board id.
    authParams: { board: encodeURIComponent(boardId) },
    plugins: isBrowser ? { LiveObjects } : {},
    autoConnect: isBrowser,
  })
}

// Connecting starts before anything is on the screen, to be live sooner. React
// may start drawing over until then, and nothing would close a client it made
// for that, so the next try gets the same one.
let unshown

function takeClient(boardId) {
  if (!isBrowser) return createClient(boardId)

  if (unshown?.boardId !== boardId) {
    unshown?.client.close()
    unshown = { boardId, client: createClient(boardId) }
  }
  return unshown.client
}

/**
 * A live connection for what is inside, for as long as that is on the screen.
 * It only reaches the given board and this person's own access requests, or
 * without a board just those.
 */
export function AblyProvider({ boardId = '', children }) {
  const [client] = useState(() => takeClient(boardId))
  const closingRef = useRef(undefined)

  // Before the effects of everything inside, which fail on a closed connection.
  // React can take this off the screen and put it back at once, as it always
  // does in development, so closing waits a moment.
  useLayoutEffect(() => {
    unshown = undefined
    clearTimeout(closingRef.current)
    client.connect()
    return () => {
      closingRef.current = setTimeout(() => client.close(), CLOSE_DELAY_MS)
    }
  }, [client])

  useEffect(() => {
    let retry
    const reconnectIfNeeded = () => {
      if (client.connection.state !== 'connected') {
        client.connect()
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        reconnectIfNeeded()
      }
    }

    // Ably never tries again by itself after this. Whoever has no access any
    // more is off the board by then.
    const handleFailed = () => {
      clearTimeout(retry)
      retry = setTimeout(reconnectIfNeeded, RETRY_DELAY_MS)
    }

    const stopListening = onReconnect(client.connection, () => {
      globalThis.dispatchEvent(new CustomEvent(ABLY_RECONNECTED_EVENT))
    })
    client.connection.on('failed', handleFailed)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    globalThis.addEventListener('online', reconnectIfNeeded)

    return () => {
      clearTimeout(retry)
      stopListening()
      client.connection.off('failed', handleFailed)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      globalThis.removeEventListener('online', reconnectIfNeeded)
    }
  }, [client])

  return (
    <AProvider client={client}>
      <AblyIdentityGuard />
      {children}
    </AProvider>
  )
}

AblyProvider.propTypes = {
  boardId: PropTypes.string,
  children: PropTypes.node,
}
