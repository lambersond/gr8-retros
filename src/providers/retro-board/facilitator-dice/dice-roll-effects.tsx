'use client'

import {
  useDiceAutoPrompt,
  useDiceRollAnimations,
  useDiceRoundFinalizer,
  useWinnerAsFacilitator,
} from './hooks'

/**
 * Runs this client's part of the shared roll: prompt, animate, finalize, and
 * choose the winner of a roll it ended as facilitator.
 */
export function DiceRollEffects() {
  useDiceAutoPrompt()
  useDiceRollAnimations()
  useDiceRoundFinalizer()
  useWinnerAsFacilitator()
  return <></>
}
