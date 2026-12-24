import { useChannel } from 'ably/react'
import { useCommentsSidebar } from '../comments-sidebar-provider'
import { BoardCardsMessageType } from '@/providers/retro-board/cards'
import { saveJson } from '@/utils/save-json'

export function useCommentsActions() {
  const { boardId } = useCommentsSidebar()
  const { publish } = useChannel(boardId)

  /** Rejects when it wasn't saved, as does updating one. */
  async function addComment(content: string, cardId?: string) {
    if (!cardId) throw new Error('There is no card to comment on')

    const newComment = await saveJson('/api/comments', 'POST', {
      content,
      cardId,
    })
    publish({
      data: {
        type: BoardCardsMessageType.ADD_CARD_COMMENT,
        payload: { newComment },
      },
    })
  }

  async function updateComment(id: string, content: string) {
    const updatedComment = await saveJson('/api/comments', 'PUT', {
      id,
      content,
    })
    publish({
      data: {
        type: BoardCardsMessageType.UPDATE_CARD_COMMENT,
        payload: { updatedComment },
      },
    })
  }

  async function deleteComment(id: string, cardId: string) {
    const resp = await fetch('/api/comments', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id }),
    })

    if (resp.ok) {
      publish({
        data: {
          type: BoardCardsMessageType.DELETE_CARD_COMMENT,
          payload: { commentId: id, cardId },
        },
      })
    }
  }

  return {
    addComment,
    updateComment,
    deleteComment,
  }
}
