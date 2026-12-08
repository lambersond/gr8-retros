import { useMemo, useState } from 'react'
import { useCanManageFacilitator } from '../hooks/use-can-manage-facilitator'
import { useFacilitatorDice } from '../hooks/use-facilitator-dice'
import { useFacilitatorDiceActions } from '../hooks/use-facilitator-dice-actions'
import {
  canReopenPicker,
  getParticipantRows,
  getRollSummary,
  isHoldingRound,
  isSessionUnfinished,
} from '../utils'
import { TIMING_TICK_MS } from './constants'
import { useNow } from './use-now'
import { formatElapsed, getSummaryText } from './utils'
import { useAuth } from '@/hooks/use-auth'
import { useViewingMembers } from '@/providers/viewing-members'
import type { RowAction } from './types'

/**
 * What the dice log shows. Everyone sees every participant's status; managers
 * also see timings. Closing the log hides that roll on this client only, and a
 * roll that was already over when this client arrived starts out hidden. It
 * can't be closed while it is my way back to the roll: my answer wasn't
 * delivered, or I'm holding up the round (say after dismissing my picker).
 */
export function useDiceGameLog() {
  const { session, isLoaded, isStale, undelivered } = useFacilitatorDice()
  const { endRoll, openMyPicker, retryUndelivered } =
    useFacilitatorDiceActions()
  const { user } = useAuth()
  const { viewingMembers } = useViewingMembers()
  const canManage = useCanManageFacilitator()
  const [hiddenSessionId, setHiddenSessionId] = useState<string>()
  const [hasLoaded, setHasLoaded] = useState(false)

  if (isLoaded && !hasLoaded) {
    setHasLoaded(true)
    if (session && (isStale || !isSessionUnfinished(session))) {
      setHiddenSessionId(session.sessionId)
    }
  }

  const isRunning = !!session && !isStale && isSessionUnfinished(session)
  const myUndelivered =
    session && undelivered?.sessionId === session.sessionId
      ? undelivered
      : undefined
  const mustStayOpen =
    !!myUndelivered ||
    (!!session && !isStale && isHoldingRound(session, user.id))
  const isOpen =
    !!session && (session.sessionId !== hiddenSessionId || mustStayOpen)
  const now = useNow(TIMING_TICK_MS, isOpen && isRunning && canManage)
  const presentIds = useMemo(
    () => new Set(Object.keys(viewingMembers)),
    [viewingMembers],
  )

  if (!session || !isOpen) return

  const getMyAction = (): RowAction | undefined => {
    if (myUndelivered) {
      const what = myUndelivered.entry.status === 'dnr' ? 'Skip' : 'Roll'
      return {
        label: `${what} not delivered — Retry`,
        onClick: retryUndelivered,
      }
    }
    if (!isStale && canReopenPicker(session, user.id)) {
      return { label: 'Roll my die', onClick: openMyPicker }
    }
  }
  const summary = getRollSummary(session)
  const headerNotes = [
    session.round > 1 && `Round ${session.round}`,
    canManage && formatElapsed((session.endedAt ?? now) - session.startedAt),
  ]

  return {
    rows: getParticipantRows(session, { presentIds, now }),
    myId: user.id,
    myAction: getMyAction(),
    summaryText: getSummaryText(summary),
    isWinner: summary.kind === 'winner',
    headerNote: headerNotes.filter(Boolean).join(' · '),
    showTimings: canManage,
    showEndRoll: canManage && isRunning,
    endRoll: () => endRoll(),
    canClose: !mustStayOpen,
    close: () => setHiddenSessionId(session.sessionId),
  }
}
