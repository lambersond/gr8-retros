import { useCallback } from 'react'
import {
  readDiceSession,
  writeNewSession,
  writeParticipant,
  writeSessionEnd,
  writeWithRetry,
} from '../live-session'
import { rollFacilitatorDie } from '../roll-die'
import {
  canReopenPicker,
  canReplaceEntry,
  countUnresolved,
  createSessionSeed,
  getFacilitatorCandidates,
  getRoundLeader,
  isResolved,
  isTargetCurrent,
  stampLate,
  toDismissedEntry,
  toPromptedEntry,
  toRolledEntry,
  toSkippedEntry,
} from '../utils'
import { useAnimateRoll } from './use-animate-roll'
import { useFacilitatorDice } from './use-facilitator-dice'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import {
  useBoardMembers,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import { useViewingMembers } from '@/providers/viewing-members'
import { reportIssue } from '@/utils/telemetry'
import type {
  FacilitatorDiceContextValue,
  ParticipantEntry,
  PickerTarget,
} from '../types'

/**
 * This client is no longer ending `sessionId`, so its finalizer may write the
 * roll's outcome after all (unless it has since gone on to end another roll).
 */
function stopEnding(
  endingSessionRef: FacilitatorDiceContextValue['endingSessionRef'],
  sessionId: string,
) {
  if (endingSessionRef.current === sessionId) {
    endingSessionRef.current = undefined
  }
}

/**
 * Everything this client writes to the shared roll. Writes read the roll as it
 * is when they run (never a render's copy), and each person only ever writes
 * their own participant entry; starting and ending write the session.
 */
export function useFacilitatorDiceActions() {
  const {
    root,
    undelivered,
    setUndelivered,
    openPickerRef,
    myWriteCountRef,
    endingSessionRef,
    winnerEndRef,
  } = useFacilitatorDice()
  const { user } = useAuth()
  const { viewingMembers } = useViewingMembers()
  const boardMembers = useBoardMembers()
  const { isClaimed } = useBoardSettings()
  const { openModal } = useModals()
  const animateRoll = useAnimateRoll()
  const userId = user.id

  /** My entry, for the roll and round it was meant for (else nothing). */
  const readMyEntry = useCallback(
    (target: PickerTarget) => {
      if (!root) return
      const session = readDiceSession(root)
      if (!isTargetCurrent(session, userId, target)) return
      return session.participants[userId]
    },
    [root, userId],
  )

  /**
   * Sends my entry, made from my entry as it was (`base`), retrying once. Each
   * attempt re-reads the roll and is skipped when it no longer applies: the
   * roll or round moved on, I wrote again since on this client, or my entry
   * can't take it any more (a roll or skip landed since).
   */
  const deliver = useCallback(
    async (
      target: PickerTarget,
      base: ParticipantEntry,
      entry: ParticipantEntry,
    ) => {
      if (!root) return
      myWriteCountRef.current += 1
      const writeNumber = myWriteCountRef.current
      const isSuperseded = () => myWriteCountRef.current !== writeNumber

      const { delivered } = await writeWithRetry(async () => {
        if (isSuperseded()) return
        const session = readDiceSession(root)
        if (!isTargetCurrent(session, userId, target)) return
        if (!canReplaceEntry(session.participants[userId], base, entry)) return
        await writeParticipant(root, userId, stampLate(entry, session))
      })
      if (!delivered) reportIssue('dice_write_failed', { write: entry.status })
      if (!isResolved(entry) || isSuperseded()) return
      setUndelivered(delivered ? undefined : { ...target, base, entry })
    },
    [root, userId, setUndelivered, myWriteCountRef],
  )

  const rollMyDie = useCallback(
    async (target: PickerTarget, color: string) => {
      const entry = readMyEntry(target)
      if (!entry || entry.status === 'rolled') return
      openPickerRef.current = undefined
      const roll = rollFacilitatorDie(user.email)
      animateRoll(roll.notation, color)
      await deliver(
        target,
        entry,
        toRolledEntry(entry, { ...roll, color }, Date.now()),
      )
    },
    [readMyEntry, openPickerRef, user.email, animateRoll, deliver],
  )

  const skipMyRoll = useCallback(
    async (target: PickerTarget) => {
      const entry = readMyEntry(target)
      if (!entry || isResolved(entry)) return
      openPickerRef.current = undefined
      reportIssue('dice_skipped')
      await deliver(target, entry, toSkippedEntry(entry, Date.now()))
    },
    [readMyEntry, openPickerRef, deliver],
  )

  const dismissMyPicker = useCallback(
    async (target: PickerTarget) => {
      const entry = readMyEntry(target)
      if (!entry || isResolved(entry)) return
      openPickerRef.current = undefined
      reportIssue('dice_dismissed')
      await deliver(target, entry, toDismissedEntry(entry))
    },
    [readMyEntry, openPickerRef, deliver],
  )

  /** Opens my dice picker for the running round and marks me as choosing. */
  const openMyPicker = useCallback(async () => {
    if (!root) return
    const session = readDiceSession(root)
    if (!session || !canReopenPicker(session, userId)) return
    const entry = session.participants[userId]
    const target = { sessionId: session.sessionId, round: entry.round }

    openPickerRef.current = { ...target, openedAt: Date.now() }
    openModal('DiceColorPickerModal', {
      onRoll: color => rollMyDie(target, color),
      onSkip: () => skipMyRoll(target),
      onDismiss: () => dismissMyPicker(target),
    })
    // Rolling after a skip leaves the skip showing until the roll lands.
    if (entry.status === 'pending' || entry.status === 'dismissed') {
      await deliver(target, entry, toPromptedEntry(entry, Date.now()))
    }
  }, [
    root,
    userId,
    openPickerRef,
    openModal,
    rollMyDie,
    skipMyRoll,
    dismissMyPicker,
    deliver,
  ])

  const retryUndelivered = useCallback(async () => {
    if (!undelivered) return
    const { base, entry, ...target } = undelivered
    setUndelivered(undefined)
    await deliver(target, base, entry)
  }, [undelivered, setUndelivered, deliver])

  /** Starts a roll for everyone eligible, replacing any roll on the board. */
  const startRoll = useCallback(async () => {
    if (!root) return
    const seed = createSessionSeed({
      sessionId: crypto.randomUUID(),
      initiatorId: userId,
      now: Date.now(),
      candidates: getFacilitatorCandidates(
        viewingMembers,
        boardMembers,
        isClaimed,
      ),
    })
    const { delivered } = await writeWithRetry(() =>
      writeNewSession(root, seed),
    )
    if (!delivered) reportIssue('dice_write_failed', { write: 'start' })
  }, [root, userId, viewingMembers, boardMembers, isClaimed])

  /**
   * Ends a roll that hasn't ended for good: later rolls show as late and never
   * change the winner. The winner is the current leader (if any), who becomes
   * the chosen facilitator once the end shows, or `chosenId` when a manager
   * picks the facilitator by hand (the pick itself chooses them).
   */
  const endRoll = useCallback(
    async (chosenId?: string) => {
      if (!root) return
      const session = readDiceSession(root)
      if (!session || session.endedAt !== undefined) return
      const { sessionId } = session
      // Don't let this client finalize the roll while the end is on its way.
      endingSessionRef.current = sessionId
      // A pick by hand overrides any end of mine still on its way.
      if (chosenId !== undefined) winnerEndRef.current = undefined

      const chosenParticipant =
        chosenId !== undefined && chosenId in session.participants
          ? chosenId
          : undefined
      const winnerId =
        chosenId === undefined ? getRoundLeader(session) : chosenParticipant
      const result = await writeWithRetry(async () => {
        // A retry must not end a roll started since, nor end one twice.
        const current = readDiceSession(root)
        if (current?.sessionId !== sessionId) return false
        if (current.endedAt !== undefined) return false
        if (chosenId === undefined && winnerId) {
          winnerEndRef.current = { sessionId, winnerId }
        }
        await writeSessionEnd(root, { endedAt: Date.now(), winnerId })
        return true
      })
      if (!result.delivered) {
        stopEnding(endingSessionRef, sessionId)
        reportIssue('dice_write_failed', { write: 'end' })
        return
      }
      if (!result.value) return

      const pending = countUnresolved(session)
      if (pending > 0) reportIssue('dice_ended_early', { pending })
    },
    [root, endingSessionRef, winnerEndRef],
  )

  return { startRoll, endRoll, openMyPicker, retryUndelivered }
}
