import { useCallback, useRef } from 'react'
import { useChannel } from 'ably/react'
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
// Sending a note again is safe: the server knows it by its id, until someone
// deletes it.
const TIMEOUT_MS = 20_000

/**
 * Saves notes in the background. `items` is what isn't saved yet. `onSaved` gets
 * the rest as the server has them.
 */
export function useNoteOutbox<T extends NewNote>(
  onSaved: (cards: Card[]) => void = noop,
) {
  const boardId = useBoardId()
  const heardRef = useRef(new Set<string>())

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
        // Someone can have deleted those that everyone has by now.
        onSaved(cards.filter(card => !heardRef.current.has(card.id)))
      } catch (error) {
        reportIssue('save_failed', { source: 'CanvasNotes' })
        throw error
      }
    },
    [boardId, onSaved],
  )
  const { items, add, retry, drop } = useOutbox(send, MAX_NOTES_PER_SAVE)

  // Everyone has it, so it was saved, even if the answer gets lost. Sent again, one
  // that was deleted since then would be back.
  useChannel(({ data }) => {
    if (data?.type !== 'ADD_CARD') return
    const card: Card = data.payload
    const isMine =
      heardRef.current.has(card.id) ||
      items.some(({ value }) => value.id === card.id)
    if (!isMine) return
    heardRef.current.add(card.id)
    drop(({ id }) => id === card.id)
    onSaved([card])
  })

  const hasFailed = items.some(item => item.hasFailed)
  useUnsaved({ hasUnsaved: items.length > 0, hasFailed, retry })

  return { items, hasFailed, add, retry }
}
