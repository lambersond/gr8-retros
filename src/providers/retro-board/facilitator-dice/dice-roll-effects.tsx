'use client'

import {
  useDiceAutoPrompt,
  useDiceRollAnimations,
  useDiceRoundFinalizer,
} from './hooks'

/** Runs this client's part of the shared roll: prompt, animate, finalize. */
export function DiceRollEffects() {
  useDiceAutoPrompt()
  useDiceRollAnimations()
  useDiceRoundFinalizer()
  return <></>
}
