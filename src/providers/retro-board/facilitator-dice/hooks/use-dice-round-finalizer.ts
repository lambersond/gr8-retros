import { useEffect, useMemo, useRef } from 'react'
import {
  readDiceSession,
  writeRollOff,
  writeSessionEnd,
  writeWithRetry,
} from '../live-session'
import {
  buildRollOff,
  getCurrentFinalizerDuty,
  getFinalizerDuty,
} from '../utils'
import { useFacilitatorDice } from './use-facilitator-dice'
import { useAuth } from '@/hooks/use-auth'
import { useBoardControlsActions } from '@/providers/retro-board/controls'
import { useViewingMembers } from '@/providers/viewing-members'
import { reportIssue } from '@/utils/telemetry'
import type { DiceSession, FinalizerDuty } from '../types'
import type { LivePath } from '@/types/live-objects'

function writeDuty(root: LivePath, session: DiceSession, duty: FinalizerDuty) {
  return duty.kind === 'winner'
    ? writeSessionEnd(root, { endedAt: Date.now(), winnerId: duty.winnerId })
    : writeRollOff(root, buildRollOff(session, duty.tiedIds, Date.now()))
}

/**
 * Writes the outcome of `round` as the roll is now, and returns it; nothing
 * when the round has moved on since (restarted, rolled off, ended).
 */
async function writeRoundOutcome(
  root: LivePath,
  round: Pick<DiceSession, 'sessionId' | 'round'>,
  userId: string,
  presentIds: ReadonlySet<string>,
): Promise<FinalizerDuty | undefined> {
  const current = readDiceSession(root)
  const duty = getCurrentFinalizerDuty(current, round, userId, presentIds)
  if (!current || !duty) return
  await writeDuty(root, current, duty)
  return duty
}

/**
 * Writes each decided round exactly once, from one client: a unique winner
 * ends the roll and becomes the chosen facilitator; a tie at the top starts a
 * roll-off between the tied. Nothing is written once a roll has ended, so a
 * manager's End Roll is final.
 */
export function useDiceRoundFinalizer() {
  const { root, session, isStale } = useFacilitatorDice()
  const { user } = useAuth()
  const { viewingMembers } = useViewingMembers()
  const updateBoardControls = useBoardControlsActions(
    a => a.updateBoardControls,
  )
  const finalizedRoundRef = useRef<string | undefined>(undefined)

  const presentIds = useMemo(
    () => new Set(Object.keys(viewingMembers)),
    [viewingMembers],
  )
  const duty =
    session && !isStale
      ? getFinalizerDuty(session, user.id, presentIds)
      : undefined

  useEffect(() => {
    if (!root || !session || !duty) return
    const roundKey = `${session.sessionId}:${session.round}`
    if (finalizedRoundRef.current === roundKey) return
    finalizedRoundRef.current = roundKey

    const finalize = async () => {
      const result = await writeWithRetry(() =>
        writeRoundOutcome(root, session, user.id, presentIds),
      )
      if (!result.delivered) {
        // Let the next change to the roll (or presence) try again.
        finalizedRoundRef.current = undefined
        reportIssue('dice_write_failed', { write: duty.kind })
        return
      }
      if (result.value?.kind === 'winner') {
        updateBoardControls({ chosenFacilitatorId: result.value.winnerId })
      }
    }
    finalize()
  }, [root, session, duty, user.id, presentIds, updateBoardControls])
}
