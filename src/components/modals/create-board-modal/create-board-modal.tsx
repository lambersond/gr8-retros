import { useRouter } from 'next/navigation'
import { useSaveInModal } from '../use-save-in-modal'
import { Modal } from '@/components/common'
import {
  CreateBoardForm,
  type CreateBoardFields,
} from '@/components/forms/create-board-form'
import { SaveFailedMessage } from '@/components/save-failed-message'
import { boardPath } from '@/utils/board-url'
import { saveJson } from '@/utils/save-json'
import type { CreateBoardModalProps } from './types'

export function CreateBoardModal({
  open = true,
  onSubmit,
}: Readonly<CreateBoardModalProps>) {
  const { isSaving, hasFailed, save, close } =
    useSaveInModal('CreateBoardModal')
  const router = useRouter()

  const createBoard = async ({
    boardName,
  }: CreateBoardFields): Promise<string> => {
    const { id } = await saveJson('/api/board', 'POST', { boardName })

    if (onSubmit) {
      await onSubmit({ boardId: id })
    }

    return id
  }

  const handleSubmit = (fields: CreateBoardFields) =>
    save(
      () => createBoard(fields),
      id => router.push(boardPath(id)),
    )

  return (
    <Modal
      title='Create New Board'
      subtitle={hasFailed && <SaveFailedMessage />}
      isOpen={open}
      onClose={close}
    >
      <CreateBoardForm onSubmit={handleSubmit} isSaving={isSaving} />
    </Modal>
  )
}
