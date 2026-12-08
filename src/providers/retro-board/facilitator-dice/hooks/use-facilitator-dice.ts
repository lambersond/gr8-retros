import { use } from 'react'
import { FacilitatorDiceContext } from '../context'

/** The shared roll plus this client's delivery and picker bookkeeping. */
export function useFacilitatorDice() {
  const context = use(FacilitatorDiceContext)
  if (!context) {
    throw new Error(
      'useFacilitatorDice must be used within FacilitatorDiceProvider',
    )
  }
  return context
}

/** The shared roll, read-only, for components outside the dice feature. */
export function useFacilitatorDiceState() {
  const { session, isStale } = useFacilitatorDice()
  return { session, isStale }
}
