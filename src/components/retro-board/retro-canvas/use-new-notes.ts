import { useCallback, useEffect, useMemo } from 'react'
import { v7 as uuidv7 } from 'uuid'
import { useOutbox } from './use-outbox'
import { useAuth } from '@/hooks/use-auth'
import { useBoardId } from '@/hooks/use-board-id'
import { ABLY_RECONNECTED_EVENT, askBeforeLeaving } from '@/providers/ably'
import {
  BoardCardsMessageType,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { MAX_NOTES_PER_SAVE } from '@/utils/canvas/constants'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'
import type { Card } from '@/types'
import type { CanvasCard, NewNote, Point } from '@/utils/canvas/types'

type AddedNote = NewNote & { createdAt: Date }

/**
 * Notes this person has just added. They are on the canvas right away and saved
 * in the background. Kept apart from the board's cards, so loading those again
 * can't lose one that isn't saved yet.
 */
export function useNewNotes() {
  const boardId = useBoardId()
  const { user } = useAuth()
  const dispatch = useBoardCardsDispatch()

  const send = useCallback(
    async (batch: AddedNote[]) => {
      try {
        const cards: Card[] = await saveJson(
          canvasUrl(boardId, 'notes'),
          'POST',
          batch.map(({ id, content, x, y }) => ({ id, content, x, y })),
        )
        for (const card of cards) {
          dispatch({ type: BoardCardsMessageType.ADD_CARD, card })
        }
      } catch (error) {
        reportIssue('save_failed', { source: 'CanvasNotes' })
        throw error
      }
    },
    [boardId, dispatch],
  )
  const { items, add, retry } = useOutbox(send, MAX_NOTES_PER_SAVE)

  // Once more on its own when the connection is back, and when the canvas turns
  // into columns: these then go in with the notes that weren't in a group, or
  // else in the last column.
  const hasFailed = items.some(item => item.hasFailed)
  useEffect(() => {
    if (!hasFailed) return
    globalThis.addEventListener(ABLY_RECONNECTED_EVENT, retry)
    return () => {
      globalThis.removeEventListener(ABLY_RECONNECTED_EVENT, retry)
      retry()
    }
  }, [hasFailed, retry])

  // Leaving the page for good would lose them. The browser asks first.
  const hasUnsaved = items.length > 0
  useEffect(() => {
    askBeforeLeaving(hasUnsaved)
    return () => askBeforeLeaving(false)
  }, [hasUnsaved])

  const addNotes = useCallback(
    (contents: string[], spots: Point[]) =>
      add(
        contents.map((content, i) => ({
          id: uuidv7(),
          content,
          createdAt: new Date(),
          ...spots[i],
        })),
      ),
    [add],
  )

  const unsaved = useMemo(
    () =>
      items.map(({ value: { x, y, ...note }, hasFailed }): CanvasCard => ({
        ...note,
        createdBy: user.name,
        at: { x, y },
        unsaved: hasFailed ? 'failed' : 'saving',
      })),
    [items, user.name],
  )

  return { unsaved, addNotes, retry }
}
