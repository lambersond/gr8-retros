import { useEffect } from 'react'
import { useAbly } from 'ably/react'
import {
  clearFreshConnectionReload,
  reloadWithFreshConnection,
} from './recovery'
import { useAuth } from '@/hooks/use-auth'
import type { ConnectionState } from 'ably'

// The states in which the server has settled who the connection belongs to.
// Ably fails a connection whose renewed token names someone else.
const SETTLED_STATES: ConnectionState[] = ['connected', 'failed']

/**
 * Makes sure the Ably connection is identified as the current user.
 *
 * Presence, votes, dice rolls and the chosen facilitator are matched by the
 * Ably clientId, so a connection carrying another identity leaves its user
 * unable to take part until they refresh. That happens when the person changes
 * under an open or recovered connection: a guest signs in, or an account signs
 * out or its session ends. A connection's clientId can't change, so the fix is
 * a reload on a fresh connection.
 */
export function useAblyIdentityGuard() {
  const ably = useAbly()
  const { status, user } = useAuth()

  useEffect(() => {
    // Until the session has loaded, the user id is only a guess.
    if (status === 'loading') return

    const verifyIdentity = () => {
      const connectedAs = ably.auth.clientId
      if (!connectedAs) return

      if (connectedAs === user.id) {
        clearFreshConnectionReload()
        return
      }

      console.warn(
        `Ably connection is identified as "${connectedAs}" but the current user is "${user.id}". Reloading on a fresh connection.`,
      )
      if (!reloadWithFreshConnection()) {
        console.error(
          'Ably connection identity still mismatched after reloading; not reloading again.',
        )
      }
    }

    if (SETTLED_STATES.includes(ably.connection.state)) {
      verifyIdentity()
    }
    ably.connection.on(SETTLED_STATES, verifyIdentity)
    return () => {
      ably.connection.off(verifyIdentity)
    }
  }, [ably, status, user.id])
}
