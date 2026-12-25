import { useMemo, useState } from 'react'
import { omit } from 'lodash'
import { findDropTarget, getDropAction } from './drop'
import type { CanvasAction, CanvasNode, Held } from './types'
import type {
  CanvasBoard,
  CanvasLayout,
  Places,
  Point,
} from '@/utils/canvas/types'
import type { NodeChange } from '@xyflow/react'

/**
 * What this person has in their hand, and what they have dropped that is still
 * being saved: it stays where they let go of it until then.
 */
export function useCanvasDrag(
  board: CanvasBoard,
  layout: CanvasLayout,
  save: (action: CanvasAction) => Promise<void>,
  toCanvas: (event: MouseEvent | TouchEvent) => Point,
) {
  const [held, setHeld] = useState<Held>()
  const [saving, setSaving] = useState<Places>({})
  const savingIds = useMemo(() => Object.keys(saving), [saving])

  const pickUp = ({ id, position }: CanvasNode) =>
    setHeld({
      id,
      position,
      // As it is now. By the time it is dropped someone may have moved it.
      fromGroupId: board.cards.find(card => card.id === id)?.cardGroupId,
    })

  const drag = (event: MouseEvent | TouchEvent, { position }: CanvasNode) =>
    setHeld(
      was =>
        was && {
          ...was,
          position,
          targetId: findDropTarget(board, layout, was, toCanvas(event)),
        },
    )

  // A second finger, or someone deleting the card, ends a drag without a drop.
  const letGoIfOver = (changes: Iterable<NodeChange<CanvasNode>>) => {
    for (const change of changes) {
      if (change.type === 'position' && !change.dragging) setHeld(undefined)
    }
  }

  const drop = async (
    event: MouseEvent | TouchEvent,
    { id, position }: CanvasNode,
  ) => {
    setHeld(undefined)
    if (!held) return
    const action = getDropAction(board, layout, held, position, toCanvas(event))
    if (!action) return

    setSaving(others => ({ ...others, [id]: position }))
    await save(action)
    setSaving(others => omit(others, id))
  }

  // On a touch screen nothing says so when what is held is deleted.
  const inHand = held && layout[held.id] ? held : undefined

  return {
    moved: inHand ? { ...saving, [inHand.id]: inHand.position } : saving,
    savingIds,
    targetId: inHand?.targetId,
    heldId: inHand?.id,
    pickUp,
    drag,
    letGoIfOver,
    drop,
  }
}
