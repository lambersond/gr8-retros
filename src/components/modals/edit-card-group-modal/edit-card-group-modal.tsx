import { useSaveInModal } from '../use-save-in-modal'
import { Modal } from '@/components/common'
import { CreateCardGroupForm } from '@/components/forms/create-card-group-form'
import { SaveFailedMessage } from '@/components/save-failed-message'
import type { EditCardGroupModalProps } from './types'

export function EditCardGroupModal({
  currentLabel,
  onSubmit,
  open = true,
}: Readonly<EditCardGroupModalProps>) {
  const { isSaving, hasFailed, save, close } =
    useSaveInModal('EditCardGroupModal')

  return (
    <Modal
      title='Edit Group'
      subtitle={hasFailed && <SaveFailedMessage />}
      isOpen={open}
      onClose={close}
    >
      <CreateCardGroupForm
        defaultLabel={currentLabel}
        isSaving={isSaving}
        onSubmit={label => save(() => onSubmit(label))}
      />
    </Modal>
  )
}
