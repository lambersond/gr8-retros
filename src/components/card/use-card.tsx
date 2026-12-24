'use client'

import { useChannel } from 'ably/react'
import { useBoardId } from '@/hooks/use-board-id'
import { useModals } from '@/hooks/use-modals'
import { useCommentsSidebarActions } from '@/providers/comments-sidebar'
import { useBoardMembers } from '@/providers/retro-board/board-settings'
import {
  BoardCardsMessageType,
  useSetDiscussed,
} from '@/providers/retro-board/cards'
import { saveJson } from '@/utils/save-json'

export function useCard({
  cardId,
  currentUserId,
}: {
  cardId: string
  currentUserId?: string
}) {
  const { openModal } = useModals()
  const id = useBoardId()
  const { publish } = useChannel(id)
  const { openSidebar } = useCommentsSidebarActions()
  const members = useBoardMembers()
  const setDiscussed = useSetDiscussed()

  const assignableUsers = members.map(member => member.user)

  const handleUpvote = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()

    const resp = await fetch('/api/card/upvote', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ cardId }),
    })

    if (resp.ok && currentUserId) {
      publish({
        data: {
          type: BoardCardsMessageType.TOGGLE_UPVOTE,
          payload: { cardId, userId: currentUserId },
        },
      })
    }
  }

  const handleDiscussed =
    (isDiscussed: boolean) => (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      setDiscussed([cardId], isDiscussed)
    }

  const handleEdit =
    (content: string) => (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      openModal('UpsertContentModal', {
        defaultContent: content,
        onSubmit: async newContent => {
          const editedCard = await saveJson('/api/card/edit', 'PUT', {
            cardId,
            content: newContent,
          })
          publish({
            data: {
              type: BoardCardsMessageType.UPDATE_CARD,
              payload: { cardId, patch: { content: editedCard.content } },
            },
          })
        },
        title: 'Edit Card',
      })
    }

  const handleDelete = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()

    openModal('ConfirmModal', {
      title: 'Delete Card',
      color: 'danger',
      message: 'Are you sure you want to delete this card?',
      onConfirm: () => {
        fetch('/api/card/delete', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({ cardId }),
        }).then(res => {
          if (res.ok) {
            publish({
              data: {
                type: BoardCardsMessageType.DELETE_CARD,
                payload: { cardId },
              },
            })
          }
        })
      },
    })
  }

  const handleAddActionItem = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    openModal('UpsertActionItemModal', {
      assignableUsers,
      title: 'Add Action Item',
      placeholder: 'Hupperduke will email client getting clarity on...',
      onSubmit: async data => {
        const newActionItem = await saveJson(
          `/api/board/${id}/card/${cardId}/action-item`,
          'POST',
          data,
        )
        publish({
          data: {
            type: BoardCardsMessageType.ADD_ACTION_ITEM,
            payload: { cardId, actionItem: newActionItem },
          },
        })
      },
    })
  }

  const handleToggleDoneActionItem =
    (actionItemId: string, isDone: boolean) =>
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      const resp = await fetch('/api/action-item/done', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ actionItemId, isDone }),
      })

      if (resp.ok) {
        publish({
          data: {
            type: BoardCardsMessageType.UPDATE_ACTION_ITEM,
            payload: { cardId, actionItemId, patch: { isDone } },
          },
        })
      }
    }

  const handleUpdateActionItem =
    (actionItemId: string, defaultContent: string, assignedToId?: string) =>
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()

      openModal('UpsertActionItemModal', {
        assignableUsers,
        title: 'Edit Action Item',
        placeholder: 'Hupperduke will edit the email getting clarity on...',
        defaultContent,
        assignedToId,
        onSubmit: async data => {
          const patch = await saveJson(
            `/api/board/${id}/card/${cardId}/action-item/${actionItemId}`,
            'PUT',
            data,
          )
          publish({
            data: {
              type: BoardCardsMessageType.UPDATE_ACTION_ITEM,
              payload: { cardId, actionItemId, patch },
            },
          })
        },
        onDelete: () => {
          fetch('/api/action-item', {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({ actionItemId }),
          }).then(res => {
            if (res.ok) {
              publish({
                data: {
                  type: BoardCardsMessageType.DELETE_ACTION_ITEM,
                  payload: { cardId, actionItemId },
                },
              })
            }
          })
        },
      })
    }

  const openCommentsSidebar = () => {
    openSidebar(cardId, id)
  }

  return {
    handleUpvote,
    handleDiscussed,
    handleEdit,
    handleDelete,
    handleAddActionItem,
    handleToggleDoneActionItem,
    handleUpdateActionItem,
    openCommentsSidebar,
  }
}
