import Image from 'next/image'
import { useSaveInModal } from '../use-save-in-modal'
import { Modal } from '@/components/common'
import { UpsertActionItemForm } from '@/components/forms/upsert-action-item-form'
import { SaveFailedMessage } from '@/components/save-failed-message'
import { useModals } from '@/hooks/use-modals'
import type { UpsertActionItemModalProps } from './types'

export function UpsertActionItemModal({
  open = true,
  defaultContent,
  assignedToId,
  placeholder,
  title = 'Add Action Item',
  onSubmit,
  onDelete,
  assignableUsers = [],
  cardOptions,
  defaultCardId,
  cardSelectionLabel,
}: Readonly<UpsertActionItemModalProps>) {
  const { openModal } = useModals()
  const { isSaving, hasFailed, save, close } = useSaveInModal(
    'UpsertActionItemModal',
  )

  const formatedAssignableUsers = assignableUsers.map(user => ({
    id: user.id,
    value: user.id,
    label: (
      <div className='flex items-center gap-2'>
        {user.image && (
          <Image
            src={user.image}
            alt={user.name}
            width={24}
            height={24}
            className='w-6 h-6 rounded-full'
          />
        )}
        <span>{user.name}</span>
      </div>
    ),
  }))

  const formattedCardOptions = cardOptions?.map(card => ({
    id: card.id,
    value: card.id,
    label: card.label,
    searchText: card.label,
  }))

  const handleSubmit = (
    content: string,
    assignedToId: string,
    cardId?: string,
  ) => {
    save(() => onSubmit({ content, assignedToId, cardId }))
  }

  const handleOnDelete = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()

    if (!onDelete) return

    openModal('ConfirmModal', {
      title: 'Delete Action Item',
      color: 'danger',
      message: 'Are you sure you want to delete this action item?',
      onConfirm: () => {
        onDelete()
        close()
      },
    })
  }

  return (
    <Modal
      title={title}
      subtitle={hasFailed && <SaveFailedMessage />}
      isOpen={open}
      onClose={close}
    >
      <UpsertActionItemForm
        defaultContent={defaultContent}
        onSubmit={handleSubmit}
        placeholder={placeholder}
        availableUsers={formatedAssignableUsers}
        defaultAssignedToId={assignedToId}
        cardOptions={formattedCardOptions}
        defaultCardId={defaultCardId}
        cardSelectionLabel={cardSelectionLabel}
        showDelete={Boolean(onDelete)}
        onDelete={handleOnDelete}
        isSaving={isSaving}
      />
    </Modal>
  )
}
