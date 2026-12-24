import { useSaveInModal } from '../use-save-in-modal'
import { Modal } from '@/components/common'
import { CreateCardGroupForm } from '@/components/forms/create-card-group-form'
import { SaveFailedMessage } from '@/components/save-failed-message'
import type { CreateCardGroupModalProps } from './types'

export function CreateCardGroupModal({
  onSubmit,
  open = true,
}: Readonly<CreateCardGroupModalProps>) {
  const { isSaving, hasFailed, save, close } = useSaveInModal(
    'CreateCardGroupModal',
  )

  return (
    <Modal
      title='Create Group'
      subtitle={hasFailed && <SaveFailedMessage />}
      isOpen={open}
      onClose={close}
    >
      <CreateCardGroupForm
        isSaving={isSaving}
        onSubmit={label => save(() => onSubmit(label))}
      />
    </Modal>
  )
}
