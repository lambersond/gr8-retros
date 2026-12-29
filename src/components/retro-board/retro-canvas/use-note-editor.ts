import { useMemo, useState } from 'react'
import { MAX_NOTE_LENGTH } from '@/utils/canvas/constants'
import { cardSize } from '@/utils/canvas/layout'
import type { CanvasBoard } from '@/utils/canvas/types'

const isTooLong = (text: string) => text.trim().length > MAX_NOTE_LENGTH

/**
 * Which note this person is changing the text of, right where it is. `board` has
 * it as large as what they are typing needs it to be.
 */
export function useNoteEditor(saved: CanvasBoard, isLocked: boolean) {
  const [editing, setEditing] = useState<{
    id: string
    /** Not on every key: laying out the canvas takes time. */
    text: string
    isHeld: boolean
  }>()
  // What was typed is saved as the field goes away.
  if (isLocked && editing) setEditing(undefined)
  const { id, text = '', isHeld = false } = editing ?? {}
  const note = saved.cards.find(card => card.id === id)

  const board = useMemo(() => {
    if (!id) return saved
    const cards = saved.cards.map(card =>
      card.id === id ? { ...card, content: text } : card,
    )
    return { ...saved, cards }
  }, [saved, id, text])

  return {
    board,
    note,
    /** Someone has just deleted it. */
    isGone: !!editing && !note,
    isHeld,
    /** So it stays open until some of it is taken out. */
    isTooLong: isTooLong(text),
    open: ({ id, content }: { id: string; content: string }, isHeld = false) =>
      setEditing({ id, text: content, isHeld }),
    change: (next: string) => {
      const isSameSize = cardSize(next).height === cardSize(text).height
      if (isSameSize && isTooLong(next) === isTooLong(text)) return
      setEditing(last => last && { ...last, text: next })
    },
    letGo: () => setEditing(last => last && { ...last, isHeld: false }),
    close: () => setEditing(undefined),
  }
}
