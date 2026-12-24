import { useSaveInModal } from '../use-save-in-modal'
import { Modal } from '@/components/common'
import { ContentForm } from '@/components/forms/content-form'
import { SaveFailedMessage } from '@/components/save-failed-message'
import type { UpsertContentModalProps } from './types'

export function UpsertContentModal({
  onSubmit,
  open = true,
  defaultContent,
  placeholder,
  title = 'Confirmation',
}: Readonly<UpsertContentModalProps>) {
  const { isSaving, hasFailed, save, close } =
    useSaveInModal('UpsertContentModal')

  return (
    <Modal
      title={title}
      subtitle={hasFailed && <SaveFailedMessage />}
      isOpen={open}
      onClose={close}
    >
      <ContentForm
        defaultContent={defaultContent}
        onSubmit={(data: string) => save(() => onSubmit(data))}
        placeholder={placeholder}
        isSaving={isSaving}
      />
    </Modal>
  )
}
