import { useState } from 'react'
import { hasWriteLanded } from '../utils'
import { useAuth } from '@/hooks/use-auth'
import type { DiceSession, UndeliveredWrite } from '../types'

/**
 * My answer Ably refused twice, which the log offers to retry. It settles on
 * its own once the answer shows in the shared roll after all (Ably applied it
 * though its promise rejected), so I'm never asked to retry what landed.
 */
export function useUndeliveredWrite(session: DiceSession | undefined) {
  const { user } = useAuth()
  const [undelivered, setUndelivered] = useState<UndeliveredWrite>()

  if (undelivered && hasWriteLanded(session, user.id, undelivered)) {
    setUndelivered(undefined)
  }
  return [undelivered, setUndelivered] as const
}
