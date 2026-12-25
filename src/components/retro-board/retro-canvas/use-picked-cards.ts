import { useMemo, useState } from 'react'
import { getPickAction } from './drop'
import type { CanvasAction } from './types'
import type { CanvasBoard, CanvasLayout } from '@/utils/canvas/types'

/** The cards this person has clicked, and what can be done with them. */
export function usePickedCards(
  board: CanvasBoard,
  layout: CanvasLayout,
  save: (action: CanvasAction) => Promise<void>,
) {
  const [picks, setPicks] = useState<string[]>([])
  // Someone else can delete a picked card. A new one has to be saved first.
  const pickedIds = useMemo(
    () =>
      picks.filter(id =>
        board.cards.some(card => card.id === id && !card.unsaved),
      ),
    [picks, board],
  )
  const action = getPickAction(board, layout, pickedIds)
  const clear = () => setPicks([])

  return {
    pickedIds,
    action,
    clear,
    toggle: (id: string) =>
      setPicks(ids =>
        ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id],
      ),
    act: () => {
      if (!action) return
      clear()
      void save(action)
    },
  }
}
