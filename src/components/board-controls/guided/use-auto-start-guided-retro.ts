import { useEffect } from 'react'
import { useStartGuidedRetro } from './use-start-guided-retro'
import { useModals } from '@/hooks/use-modals'
import {
  useBoardPermissions,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import { useBoardControlsState } from '@/providers/retro-board/controls'
import { takeGuidedStartRequest } from '@/utils/guided-retros'

/** Starts the guided retro a new board was made for, once it has loaded. */
export function useAutoStartGuidedRetro() {
  const { boardId } = useBoardSettings()
  const { user } = useBoardPermissions()
  const { isReady, isActive } = useBoardControlsState(s => ({
    isReady: s.isReady,
    isActive: !!s.boardControls.guided?.isActive,
  }))
  const start = useStartGuidedRetro()
  const { openModal } = useModals()

  useEffect(() => {
    if (!isReady || !user.hasFacilitator) return
    if (!takeGuidedStartRequest(boardId) || isActive) return

    start().then(result => {
      if (result === 'started') return
      openModal('ConfirmModal', {
        title: 'Your guided retro didn’t start',
        message:
          result === 'used-up'
            ? 'You have used all your free guided retros. The board is ready to use without one.'
            : 'The board is ready. To try again, open the controls at the top and choose Start Guided Retro.',
        confirmButtonText: 'Got it',
        hideCancelButton: true,
        onConfirm: () => {},
      })
    })
  }, [boardId, isReady, isActive, user.hasFacilitator, start, openModal])
}
