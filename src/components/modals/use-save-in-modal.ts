import { useTransition } from 'react'
import { useModals } from '@/hooks/use-modals'
import { useSave } from '@/hooks/use-save'
import type { Modal } from '@/types/modals'

/**
 * Keeps a modal open, with what was typed, until its save has gone through. And
 * if that leads to another page, until that is there.
 */
export function useSaveInModal(modal: Modal) {
  const { closeModal } = useModals()
  const { status, save, forget } = useSave(modal)
  const [isClosing, startClosing] = useTransition()

  const close = () => {
    forget()
    closeModal(modal)
  }

  return {
    isSaving: status === 'saving' || isClosing,
    hasFailed: status === 'failed',
    save: <T>(saving: () => Promise<T>, onSaved?: (saved: T) => void) =>
      save(saving, saved =>
        startClosing(() => {
          closeModal(modal)
          onSaved?.(saved)
        }),
      ),
    close,
  }
}
