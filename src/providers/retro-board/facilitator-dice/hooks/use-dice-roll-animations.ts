import { useEffect, useRef } from 'react'
import { getNewlyRolled } from '../utils'
import { useAnimateRoll } from './use-animate-roll'
import { useFacilitatorDice } from './use-facilitator-dice'
import { useAuth } from '@/hooks/use-auth'
import type { DiceSession } from '../types'

/**
 * Animates other people's rolls as they land, with the stored notation so every
 * client shows the same die. Rolls already made when this client loaded are
 * not replayed; my own roll is animated where I roll it.
 */
export function useDiceRollAnimations() {
  const { session, isLoaded } = useFacilitatorDice()
  const { user } = useAuth()
  const animateRoll = useAnimateRoll()
  // Undefined until the first synced snapshot, which is never animated.
  const previousRef = useRef<{ session: DiceSession | undefined }>(undefined)

  useEffect(() => {
    if (!isLoaded) return
    const previous = previousRef.current
    previousRef.current = { session }
    if (!previous) return

    for (const { notation, color } of getNewlyRolled(
      previous.session,
      session,
      user.id,
    )) {
      animateRoll(notation, color)
    }
  }, [isLoaded, session, user.id, animateRoll])
}
