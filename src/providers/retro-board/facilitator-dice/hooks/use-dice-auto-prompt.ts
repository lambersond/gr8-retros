import { useEffect, useRef } from 'react'
import { isPickerStillWanted, shouldAutoPrompt } from '../utils'
import { useFacilitatorDice } from './use-facilitator-dice'
import { useFacilitatorDiceActions } from './use-facilitator-dice-actions'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'

/**
 * Opens my dice picker once per round when I'm a participant who hasn't
 * answered, including after a refresh or reconnect (the state comes from the
 * synced roll, not from a message I might have missed). Takes the picker down
 * once it no longer applies.
 */
export function useDiceAutoPrompt() {
  const { session, isStale, openPickerRef } = useFacilitatorDice()
  const { user } = useAuth()
  const { openMyPicker } = useFacilitatorDiceActions()
  const { closeModal } = useModals()
  const promptedRoundRef = useRef<string | undefined>(undefined)

  const promptRound =
    session && !isStale && shouldAutoPrompt(session, user.id)
      ? `${session.sessionId}:${session.round}`
      : undefined

  useEffect(() => {
    if (!promptRound || promptedRoundRef.current === promptRound) return
    promptedRoundRef.current = promptRound
    openMyPicker()
  }, [promptRound, openMyPicker])

  useEffect(() => {
    const picker = openPickerRef.current
    if (!picker || isPickerStillWanted(session, user.id, picker)) return
    openPickerRef.current = undefined
    closeModal('DiceColorPickerModal')
  }, [session, user.id, openPickerRef, closeModal])
}
