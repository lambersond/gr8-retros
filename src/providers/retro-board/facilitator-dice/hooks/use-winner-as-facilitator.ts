import { useEffect } from 'react'
import { FACILITATOR_RETRY_MS, WINNER_END_MAX_AGE_MS } from '../constants'
import { readDiceSession, writeWithRetry } from '../live-session'
import { getWinnerEndState } from '../utils'
import { useFacilitatorDice } from './use-facilitator-dice'
import { useBoardControlsActions } from '@/providers/retro-board/controls'
import { reportIssue } from '@/utils/telemetry'

/**
 * Makes the winner of an end this client sent the chosen facilitator, once
 * the shared roll shows that end. It goes by the roll, not by the end write's
 * promise: Ably can apply a write and still reject it (the ACK was lost), and
 * nothing else would choose the winner of a roll that has ended. Only an end
 * this client sent is acted on, so nobody else's choice is overruled.
 */
export function useWinnerAsFacilitator() {
  const { root, session, winnerEndRef } = useFacilitatorDice()
  const updateBoardControls = useBoardControlsActions(
    a => a.updateBoardControls,
  )

  useEffect(() => {
    const end = winnerEndRef.current
    if (!root || !end) return
    const state = getWinnerEndState(session, end)
    if (state === 'waiting') return
    winnerEndRef.current = undefined
    if (state === 'superseded') return
    // Only soon after the end was sent: a client that comes back from a long
    // drop must not re-crown someone the room may have released since.
    if (Date.now() - end.sentAt > WINNER_END_MAX_AGE_MS) {
      reportIssue('dice_winner_end_expired')
      return
    }

    const chooseWinner = async () => {
      const { delivered } = await writeWithRetry(async () => {
        // The retry is skipped if the roll has moved on during its wait.
        if (getWinnerEndState(readDiceSession(root), end) !== 'landed') return
        await updateBoardControls({ chosenFacilitatorId: end.winnerId })
      }, FACILITATOR_RETRY_MS)
      if (!delivered) reportIssue('dice_write_failed', { write: 'facilitator' })
    }
    chooseWinner()
  }, [root, session, winnerEndRef, updateBoardControls])
}
