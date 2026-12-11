'use client'

import { useCallback, useLayoutEffect, useRef } from 'react'
import { GuidedPhase } from '@/enums'
import {
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'

// Moves the guided session from one phase to another using the session as it
// is when called, not as it was when the caller rendered. Confirm modals keep
// the onConfirm they were opened with, but setGuidedPhase closes over that
// render's board controls, and re-applying a phase writes them back, undoing
// whatever changed on the board while the modal sat open.
// `from` turns a confirm that lands after someone else already moved the
// session on into a no-op rather than re-applying a phase. What follows it is
// passed to setGuidedPhase as given: the phase to move to and, entering Vote,
// the votes per person and mode to open the vote with.
export function useGuidedPhaseTransition() {
  const phase = useBoardControlsState(
    s => s.boardControls.guided?.phase ?? GuidedPhase.REFLECT,
  )
  const setGuidedPhase = useBoardControlsActions(a => a.setGuidedPhase)
  const latestRef = useRef<
    { phase: GuidedPhase; setGuidedPhase: typeof setGuidedPhase } | undefined
  >(undefined)

  useLayoutEffect(() => {
    latestRef.current = { phase, setGuidedPhase }
    // The header unmounts the guided controls the moment someone ends the
    // session, so the ref stops tracking while a confirm can still be on
    // screen. Clearing it keeps that confirm from re-activating the session.
    return () => {
      latestRef.current = undefined
    }
  }, [phase, setGuidedPhase])

  return useCallback(
    (from: GuidedPhase, ...move: Parameters<typeof setGuidedPhase>) => {
      const latest = latestRef.current
      if (latest?.phase !== from) return
      latest.setGuidedPhase(...move)
    },
    [],
  )
}
