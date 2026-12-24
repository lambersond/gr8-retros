import { useModals } from '@/hooks/use-modals'
import { useSave } from '@/hooks/use-save'
import type { Modal } from '@/types/modals'

/** Keeps a modal open, with what was typed, until its save has gone through. */
export function useSaveInModal(modal: Modal) {
  const { closeModal } = useModals()
  const { status, save, forget } = useSave(modal)

  const close = () => {
    forget()
    closeModal(modal)
  }

  return {
    isSaving: status === 'saving',
    hasFailed: status === 'failed',
    save: <T>(saving: () => Promise<T>, onSaved?: (saved: T) => void) =>
      save(saving, saved => {
        close()
        onSaved?.(saved)
      }),
    close,
  }
}
