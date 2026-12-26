import { useChannel } from 'ably/react'
import { useAuth } from '@/hooks/use-auth'
import { useBoardId } from '@/hooks/use-board-id'
import { useModals } from '@/hooks/use-modals'
import { useColumnItems } from '@/providers/retro-board/cards'
import { boardApiPath } from '@/utils/board-url'
import { saveJson } from '@/utils/save-json'

export function useColumn(
  columnType: string,
  title: string,
  placeholder?: string,
) {
  const id = useBoardId()
  const { user } = useAuth()
  const items = useColumnItems(columnType)
  const { openModal } = useModals()
  const { publish } = useChannel(id as string)

  const handleAddCard = () => {
    openModal('UpsertContentModal', {
      onSubmit: async content => {
        const newCard = await saveJson(boardApiPath(id, 'content'), 'POST', {
          content,
          type: columnType,
        })
        publish({ data: { type: 'ADD_CARD', payload: newCard } })
      },
      title,
      placeholder,
    })
  }

  return { items, handleAddCard, user }
}
