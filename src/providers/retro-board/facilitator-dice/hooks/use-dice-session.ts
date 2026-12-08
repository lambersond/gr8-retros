import { useEffect, useState } from 'react'
import { readDiceSession, subscribeToDiceSession } from '../live-session'
import { isSessionStale } from '../utils'
import type { DiceSessionState } from '../types'
import type { LivePath } from '@/types/live-objects'

const NOT_LOADED: DiceSessionState = {
  session: undefined,
  isLoaded: false,
  isStale: false,
}

/**
 * Follows the shared roll. Staleness is decided when a client first sees a
 * roll, so one that runs long in an open tab never turns stale mid-roll.
 */
export function useDiceSession(root: LivePath | undefined): DiceSessionState {
  const [state, setState] = useState(NOT_LOADED)

  useEffect(() => {
    if (!root) return

    const read = () => {
      const session = readDiceSession(root)
      setState(previous => ({
        session,
        isLoaded: true,
        isStale:
          !!session &&
          (session.sessionId === previous.session?.sessionId
            ? previous.isStale
            : isSessionStale(session, Date.now())),
      }))
    }

    read()
    const subscription = subscribeToDiceSession(root, read)
    return () => subscription.unsubscribe()
  }, [root])

  return state
}
