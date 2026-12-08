import { use, useCallback, useEffect, useMemo, useRef } from 'react'
import { ModalStateCtx } from '@/components/modals/modal-provider'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import {
  useBoardMembers,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import { useBoardControlsActions } from '@/providers/retro-board/controls'
import {
  canReopenPicker,
  getFacilitatorCandidates,
  isSessionUnfinished,
  useFacilitatorDiceActions,
  useFacilitatorDiceState,
} from '@/providers/retro-board/facilitator-dice'
import { useViewingMembers } from '@/providers/viewing-members'
import { reportIssue } from '@/utils/telemetry'
import type { ModalMap } from '@/types'

type ChooseFacilitatorModalProps = Parameters<
  ModalMap['ChooseFacilitatorModal']
>[0]

/**
 * Opens the Choose Facilitator modal and keeps it current while it is open: a
 * member promoted (or arriving) while it is showing appears in the candidate
 * list without anyone having to close and reopen it.
 */
export function useChooseFacilitatorModal() {
  const { viewingMembers } = useViewingMembers()
  const boardMembers = useBoardMembers()
  const { isClaimed } = useBoardSettings()
  const updateBoardControls = useBoardControlsActions(
    a => a.updateBoardControls,
  )
  const { user } = useAuth()
  const { openModal } = useModals()
  const { startRoll, pickFacilitator, openMyPicker } =
    useFacilitatorDiceActions()
  const { session, isStale } = useFacilitatorDiceState()
  const isOpen = use(ModalStateCtx)?.ChooseFacilitatorModal?.open ?? false

  // A running roll is restarted only after confirming, since it throws away
  // everyone's rolls; I can also (re)open my own picker in it.
  const rollInProgress = !!session && !isStale && isSessionUnfinished(session)
  const canRollMyDie = rollInProgress && canReopenPicker(session, user.id)
  const rollLabel = rollInProgress ? 'Restart Roll' : 'Roll for Facilitator'

  const candidates = useMemo(
    () =>
      getFacilitatorCandidates(viewingMembers, boardMembers, isClaimed).map(
        ({ clientId, name, image }) => ({ id: clientId, name, image }),
      ),
    [viewingMembers, boardMembers, isClaimed],
  )
  const rollDisabled = candidates.length === 0

  const props: ChooseFacilitatorModalProps = {
    candidates,
    rollDisabled,
    rollLabel,
    onSelect: clientId => {
      updateBoardControls({ chosenFacilitatorId: clientId })
      // The roll's log shows the pick, and a roll not ended yet (even one
      // nobody rolled in, or one decided but not written) ends with it, so no
      // later roll overrules it.
      if (session) pickFacilitator(clientId)
    },
    onRoll: () => {
      if (!rollInProgress) {
        startRoll()
        return
      }
      openModal('ConfirmModal', {
        title: 'Restart Roll',
        message: 'Restart the roll for everyone?',
        confirmButtonText: 'Restart',
        onConfirm: () => {
          reportIssue('dice_restarted')
          startRoll()
        },
      })
    },
    onRollMyDie: canRollMyDie ? openMyPicker : undefined,
  }

  // The modal renders outside the board's providers, so it only sees the props
  // it was opened with. Keep the latest props in a ref and re-push them only
  // when what the modal displays changes; keying the push on the data (not the
  // callbacks) means an unstable callback can't cause an open/re-render loop.
  const latestPropsRef = useRef(props)
  useEffect(() => {
    latestPropsRef.current = props
  })

  useEffect(() => {
    if (isOpen) openModal('ChooseFacilitatorModal', latestPropsRef.current)
  }, [isOpen, candidates, rollDisabled, rollLabel, canRollMyDie, openModal])

  return useCallback(
    () => openModal('ChooseFacilitatorModal', latestPropsRef.current),
    [openModal],
  )
}
