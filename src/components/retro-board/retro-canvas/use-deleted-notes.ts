import { useState } from 'react'
import { without } from 'lodash'
import { useBoardId } from '@/hooks/use-board-id'
import {
  BoardCardsMessageType,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'
import type { Places } from '@/utils/canvas/types'

/**
 * Deletes someone's own notes, on this screen right away. They are back if that
 * can't be saved.
 */
export function useDeletedNotes() {
  const boardId = useBoardId()
  const dispatch = useBoardCardsDispatch()
  const [deletedIds, setDeletedIds] = useState<string[]>([])
  const [hasFailed, setHasFailed] = useState(false)

  /** `places` is where the last note of a group stays. */
  const deleteNotes = async (ids: string[], places: Places) => {
    setHasFailed(false)
    setDeletedIds(all => [...all, ...ids])
    try {
      const url = canvasUrl(boardId, 'notes')
      const { endedGroups } = await saveJson(url, 'DELETE', { ids, places })
      for (const cardId of ids) {
        dispatch({ type: BoardCardsMessageType.DELETE_CARD, cardId })
      }
      for (const ended of endedGroups) {
        dispatch({ type: BoardCardsMessageType.DELETE_CARD_GROUP, ...ended })
      }
      dispatch({ type: BoardCardsMessageType.MOVE_ITEMS, places })
    } catch {
      reportIssue('save_failed', { source: 'CanvasNotesDeleted' })
      setHasFailed(true)
    }
    setDeletedIds(all => without(all, ...ids))
  }

  return { deletedIds, deleteNotes, hasFailed }
}
