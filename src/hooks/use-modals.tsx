import { use, useCallback } from 'react'
import { ModalDispatchCtx } from './modal-contexts'
import type { Modal, ModalMap } from '@/types/modals'

export const useModals = () => {
  const dispatch = use(ModalDispatchCtx)

  // Memoized so consumers can safely list these in effect dependency arrays
  // without re-firing on every render (dispatch from useReducer is stable).
  const openModal = useCallback(
    <M extends Modal>(modal: M, props: Parameters<ModalMap[M]>[0]) =>
      dispatch?.({ type: 'open', modal, props }),
    [dispatch],
  )

  const closeModal = useCallback(
    (modal: Modal) => dispatch?.({ type: 'close', modal }),
    [dispatch],
  )

  if (!dispatch) {
    throw new Error('useModals must be used within a ModalProvider')
  }

  return { openModal, closeModal }
}
