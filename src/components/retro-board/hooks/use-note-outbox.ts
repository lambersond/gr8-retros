import { useCallback } from 'react'
import { noop, pick } from 'lodash'
import { useOutbox } from './use-outbox'
import { useUnsaved } from './use-unsaved'
import { useBoardId } from '@/hooks/use-board-id'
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
          batch.map(note =>
            pick(note, 'id', 'content', 'x', 'y', 'color', 'isAnonymous'),
          ),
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

  const hasFailed = items.some(item => item.hasFailed)
  useUnsaved({ hasUnsaved: items.length > 0, hasFailed, retry })

  return { items, hasFailed, add, retry }
}
