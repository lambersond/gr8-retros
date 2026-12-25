import { useCallback, useEffect } from 'react'
import { noop } from 'lodash'
import { useOutbox } from './use-outbox'
import { useBoardId } from '@/hooks/use-board-id'
import { ABLY_RECONNECTED_EVENT, askBeforeLeaving } from '@/providers/ably'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { MAX_NOTES_PER_SAVE } from '@/utils/canvas/constants'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'
import type { Card } from '@/types'
import type { NewNote } from '@/utils/canvas/types'

// The next ones wait for it, so a poor connection can't take forever to fail.
// Sending a note again is safe: the server knows it by its id.
const TIMEOUT_MS = 20_000

/**
 * Saves notes in the background. `items` is what isn't saved yet. `onSaved` gets
 * the rest as the server has them.
 */
export function useNoteOutbox<T extends NewNote>(
  onSaved: (cards: Card[]) => void = noop,
) {
  const boardId = useBoardId()

  const send = useCallback(
    async (batch: T[]) => {
      try {
        const cards: Card[] = await saveJson(
          canvasUrl(boardId, 'notes'),
          'POST',
          batch.map(({ id, content, x, y }) => ({ id, content, x, y })),
          AbortSignal.timeout(TIMEOUT_MS),
        )
        onSaved(cards)
      } catch (error) {
        reportIssue('save_failed', { source: 'CanvasNotes' })
        throw error
      }
    },
    [boardId, onSaved],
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

  return { items, hasFailed, add, retry }
}
