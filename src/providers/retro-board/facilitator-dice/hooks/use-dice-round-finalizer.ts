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
import { useViewingMembers } from '@/providers/viewing-members'
import { reportIssue } from '@/utils/telemetry'
import type {
  DiceSession,
  FacilitatorDiceContextValue,
  FinalizerDuty,
} from '../types'
import type { LivePath } from '@/types/live-objects'

function writeDuty(root: LivePath, session: DiceSession, duty: FinalizerDuty) {
  switch (duty.kind) {
    case 'winner': {
      const { winnerId } = duty
      return writeSessionEnd(root, { endedAt: Date.now(), winnerId })
    }
    case 'no-winner': {
      return writeSessionEnd(root, { endedAt: Date.now() })
    }
    default: {
      return writeRollOff(root, buildRollOff(session, duty.tiedIds, Date.now()))
    }
  }
}

/**
 * Writes the outcome of `round` as the roll is now; nothing when the round has
 * moved on since (restarted, rolled off, ended). A winner is remembered before
 * the end is sent, to become the chosen facilitator once the roll shows it.
 */
async function writeRoundOutcome(
  root: LivePath,
  round: Pick<DiceSession, 'sessionId' | 'round'>,
  userId: string,
  presentIds: ReadonlySet<string>,
  winnerEndRef: FacilitatorDiceContextValue['winnerEndRef'],
): Promise<void> {
  const current = readDiceSession(root)
  const duty = getCurrentFinalizerDuty(current, round, userId, presentIds)
  if (!current || !duty) return
  if (duty.kind === 'winner') {
    winnerEndRef.current = {
      sessionId: current.sessionId,
      winnerId: duty.winnerId,
      sentAt: Date.now(),
    }
  }
  await writeDuty(root, current, duty)
}

/**
 * Writes each decided round exactly once, from one client: a unique winner
 * ends the roll (and becomes the chosen facilitator, see
 * useWinnerAsFacilitator); a round nobody rolled in ends without one (managers
 * choose by hand); a tie at the top starts a roll-off between the tied.
 * Nothing is written once a roll has ended, or while this client is ending
 * it, so a manager's End Roll is final.
 */
export function useDiceRoundFinalizer() {
  const { root, session, isStale, endingSessionRef, winnerEndRef } =
    useFacilitatorDice()
  const { user } = useAuth()
  const { viewingMembers } = useViewingMembers()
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
    const { sessionId } = session
    const isBeingEnded = () => endingSessionRef.current === sessionId
    const roundKey = `${sessionId}:${session.round}`
    if (isBeingEnded() || finalizedRoundRef.current === roundKey) return
    finalizedRoundRef.current = roundKey

    const finalize = async () => {
      const { delivered } = await writeWithRetry(async () => {
        if (isBeingEnded()) return
        await writeRoundOutcome(
          root,
          session,
          user.id,
          presentIds,
          winnerEndRef,
        )
      })
      if (!delivered) {
        // Let the next change to the roll (or presence) try again.
        finalizedRoundRef.current = undefined
        reportIssue('dice_write_failed', { write: duty.kind })
      }
    }
    finalize()
  }, [root, session, duty, user.id, presentIds, endingSessionRef, winnerEndRef])
}
