import { useCallback, useEffect, useMemo, useState } from 'react'
import { parsePositions } from './layout'
import { useLiveObjectsRoot } from '@/hooks/use-live-objects-root'
import { CANVAS_POSITIONS_KEY } from '@/providers/retro-board/controls/constants'
import { toWritePromise, writeErrorCode } from '@/utils/live-object-writes'
import { reportIssue } from '@/utils/telemetry'
import type { Positions } from './types'

/**
 * Where people have put the cards and groups on the board's canvas. Items
 * nobody has moved yet aren't in it (see `layoutCanvas`).
 */
export function useCanvasPositions(boardId: string) {
  const { root } = useLiveObjectsRoot(boardId)
  const [shared, setShared] = useState<Positions>()
  // Moves on their way to Ably, oldest first. They only show up in the shared
  // positions once accepted, so until then they are laid over them; otherwise
  // someone else's move would briefly put an item back where it came from.
  const [unsent, setUnsent] = useState<Positions[]>([])
  const [moveFailed, setMoveFailed] = useState(false)

  useEffect(() => {
    if (!root) return
    const path = root.get(CANVAS_POSITIONS_KEY)
    const read = () => setShared(parsePositions(path.compact()))

    read()
    const subscription = path.subscribe(read)
    return () => subscription.unsubscribe()
  }, [root])

  /**
   * Puts items somewhere for everyone, in one message. Never rejects: a move
   * that can't be shared is undone, reported, and turns on `moveFailed`.
   */
  const moveItems = useCallback(
    async (move: Positions) => {
      if (!root) return
      setMoveFailed(false)
      setUnsent(moves => [...moves, move])
      try {
        await toWritePromise(() =>
          root.get(CANVAS_POSITIONS_KEY).batch(context => {
            for (const [id, position] of Object.entries(move)) {
              context.set(id, position)
            }
          }),
        )
      } catch (error) {
        reportIssue('canvas_move_failed', {
          items: Object.keys(move).length,
          code: writeErrorCode(error),
        })
        setMoveFailed(true)
      } finally {
        setUnsent(moves => moves.filter(other => other !== move))
      }
    },
    [root],
  )

  /** Undefined until loaded. */
  const positions = useMemo<Positions | undefined>(
    () => shared && Object.assign({}, shared, ...unsent),
    [shared, unsent],
  )

  return { positions, moveItems, moveFailed }
}
