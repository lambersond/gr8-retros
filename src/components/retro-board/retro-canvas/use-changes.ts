import { useCallback, useMemo, useState } from 'react'
import { useOutbox } from '../hooks/use-outbox'
import { useBoardId } from '@/hooks/use-board-id'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { MAX_CHANGES_PER_SAVE } from '@/utils/canvas/constants'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'

/**
 * Changes things on the canvas, on this screen right away. `changed` is what is
 * still being saved, to lay over the board, and `onSaved` gets it once it is.
 * What can't be saved goes back.
 */
export function useChanges<T>(
  part: 'places' | 'colors',
  onSaved: (changes: Record<string, T>) => void,
) {
  const boardId = useBoardId()
  const [hasFailed, setHasFailed] = useState(false)

  const send = useCallback(
    async (batch: Record<string, T>[]) => {
      const changes: Record<string, T> = Object.assign({}, ...batch)
      try {
        await saveJson(canvasUrl(boardId, part), 'PUT', changes)
        onSaved(changes)
      } catch {
        reportIssue('save_failed', { source: `Canvas ${part}` })
        setHasFailed(true)
      }
    },
    [boardId, part, onSaved],
  )
  const { items, add } = useOutbox(send, MAX_CHANGES_PER_SAVE)

  const change = useCallback(
    (changes: Record<string, T>) => {
      setHasFailed(false)
      // One by one, so that no batch has more than the server takes.
      add(Object.entries(changes).map(([id, to]) => ({ [id]: to })))
    },
    [add],
  )
  const changed = useMemo<Record<string, T>>(
    () => Object.assign({}, ...items.map(item => item.value)),
    [items],
  )

  return { changed, change, hasFailed }
}
