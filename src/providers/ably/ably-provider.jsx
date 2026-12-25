'use client'

import { useEffect, useRef } from 'react'
import * as Ably from 'ably'
import { LiveObjects } from 'ably/liveobjects'
import { AblyProvider as AProvider } from 'ably/react'
import PropTypes from 'prop-types'
import { listenForLeaving } from './leaving'
import { onReconnect } from './on-reconnect'
import { saveRecoveryKey, takeRecoveryKey } from './recovery'
import { getOrCreateAnonymousId } from '@/utils/anonymous-user'

export const ABLY_RECONNECTED_EVENT = 'ably:reconnected'

function createClient() {
  // Pages are drawn on the server too, where nothing would ever use or close
  // the connection, or stop the timer LiveObjects starts for each channel.
  const isBrowser = globalThis.window !== undefined

  // The token request below names a guest's connection after this cookie, so it
  // has to exist first.
  if (isBrowser) {
    getOrCreateAnonymousId()
    listenForLeaving()
  }

  const recoveryKey = takeRecoveryKey()

  return new Ably.Realtime({
    authUrl: `${process.env.NEXT_PUBLIC_SITE_URL}/api/ably/token`,
    plugins: isBrowser ? { LiveObjects } : {},
    autoConnect: isBrowser,
    ...(recoveryKey ? { recover: recoveryKey } : {}),
  })
}

export function AblyProvider({ children }) {
  const clientRef = useRef(null)
  clientRef.current ??= createClient()
  const client = clientRef.current

  useEffect(() => {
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

    const handleBeforeUnload = () => {
      saveRecoveryKey(client.connection.createRecoveryKey())
    }

    const stopListening = onReconnect(client.connection, () => {
      globalThis.dispatchEvent(new CustomEvent(ABLY_RECONNECTED_EVENT))
    })
    document.addEventListener('visibilitychange', handleVisibilityChange)
    globalThis.addEventListener('online', reconnectIfNeeded)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      stopListening()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      globalThis.removeEventListener('online', reconnectIfNeeded)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [client])

  return <AProvider client={client}>{children}</AProvider>
}

AblyProvider.propTypes = {
  children: PropTypes.node,
}
