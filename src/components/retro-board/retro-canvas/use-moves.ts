import { useCallback, useMemo, useState } from 'react'
import { useOutbox } from '../hooks/use-outbox'
import { useBoardId } from '@/hooks/use-board-id'
import {
  BoardCardsMessageType,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { MAX_PLACES_PER_SAVE } from '@/utils/canvas/constants'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'
import type { Places } from '@/utils/canvas/types'

/**
 * Moves things on the canvas, on this screen right away. `moved` is what is still
 * being saved, to lay over the board. What can't be saved goes back.
 */
export function useMoves() {
  const boardId = useBoardId()
  const dispatch = useBoardCardsDispatch()
  const [hasFailed, setHasFailed] = useState(false)

  const send = useCallback(
    async (batch: Places[]) => {
      const places: Places = Object.assign({}, ...batch)
      try {
        await saveJson(canvasUrl(boardId, 'places'), 'PUT', places)
        dispatch({ type: BoardCardsMessageType.MOVE_ITEMS, places })
      } catch {
        reportIssue('save_failed', { source: 'CanvasMove' })
        setHasFailed(true)
      }
    },
    [boardId, dispatch],
  )
  const { items, add } = useOutbox(send, MAX_PLACES_PER_SAVE)

  const move = useCallback(
    (places: Places) => {
      setHasFailed(false)
      add([places])
    },
    [add],
  )
  const moved = useMemo<Places>(
    () => Object.assign({}, ...items.map(item => item.value)),
    [items],
  )

  return { moved, move, hasFailed }
}
