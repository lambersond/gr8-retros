import { useRouter } from 'next/navigation'
import { Modal } from '@/components/common'
import {
  CreateBoardForm,
  type CreateBoardFields,
} from '@/components/forms/create-board-form'
import { useModals } from '@/hooks/use-modals'
import { requestGuidedStart } from '@/utils/guided-retros'
import type { CreateBoardModalProps } from './types'

export function CreateBoardModal({
  open = true,
  onSubmit,
  guidedRetrosLeft,
}: Readonly<CreateBoardModalProps>) {
  const { closeModal } = useModals()
  const router = useRouter()

  const onClose = () => {
    closeModal('CreateBoardModal')
  }

  const handleConfirm = async ({ boardName, isGuided }: CreateBoardFields) => {
    const resp = await fetch('/api/board', {
      method: 'POST',
      body: JSON.stringify({ boardName, isGuided }),
    })

    const body = await resp.json()

    if (onSubmit) {
      await onSubmit({ boardId: body.id })
    }

    if (isGuided) requestGuidedStart(body.id)
    router.push(`/retro/${body.id}`)
    onClose()
  }

  return (
    <Modal title='Create New Board' isOpen={open} onClose={onClose}>
      <CreateBoardForm
        onSubmit={handleConfirm}
        guidedRetrosLeft={guidedRetrosLeft}
      />
    </Modal>
  )
}
