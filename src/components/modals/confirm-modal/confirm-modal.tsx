import { useId } from 'react'
import { Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { ConfirmModalProps } from './types'

export function ConfirmModal({
  onConfirm,
  onCancel,
  open = true,
  message = 'Are you sure you want to proceed?',
  title = 'Confirmation',
  confirmButtonText = 'Confirm',
  cancelButtonText = 'Cancel',
  color = 'primary',
  isConfirmFocused = false,
}: Readonly<ConfirmModalProps>) {
  const { closeModal } = useModals()
  const messageId = useId()

  const onClose = () => {
    closeModal('ConfirmModal')
  }

  const handleCancel = () => {
    onCancel?.()
    onClose()
  }

  const handleConfirm = () => {
    onConfirm()
    onClose()
  }

  return (
    <Modal title={title} isOpen={open} onClose={handleCancel}>
      <span
        id={messageId}
        className='my-8 font-bold italic text-text-primary text-xl'
      >
        {message}
      </span>
      <div className='flex justify-end mt-4 gap-2'>
        <button onClick={handleCancel} className={colorMap.cancel[color]}>
          {cancelButtonText}
        </button>
        <button
          onClick={handleConfirm}
          onKeyDown={event => {
            // Still the key press that brought up the question.
            if (event.repeat) event.preventDefault()
          }}
          autoFocus={isConfirmFocused}
          aria-describedby={messageId}
          className={colorMap.confirm[color]}
        >
          {confirmButtonText}
        </button>
      </div>
    </Modal>
  )
}

const colorMap = {
  confirm: {
    primary:
      'bg-primary/85 py-2 px-4 hover:bg-primary rounded-xl text-lg text-text-primary uppercase text-center font-bold cursor-pointer flex items-center justify-center gap-2',
    danger:
      'px-4 py-2 bg-danger/90 text-white/90 hover:text-white hover:bg-danger cursor-pointer rounded-lg text-lg font-bold uppercase',
  },
  cancel: {
    primary:
      'border border-secondary py-2 px-4 hover:border-primary rounded-xl text-lg text-secondary uppercase text-center font-bold cursor-pointer flex items-center justify-center gap-2',
    danger:
      'px-4 py-2 text-text-primary border-2 border-border-dark hover:border-text-primary hover:bg-hover cursor-pointer rounded-lg text-lg font-bold uppercase',
  },
}
