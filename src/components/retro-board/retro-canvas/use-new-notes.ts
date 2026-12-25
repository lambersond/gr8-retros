import { useCallback, useMemo } from 'react'
import { v7 as uuidv7 } from 'uuid'
import { useNoteOutbox } from '../hooks/use-note-outbox'
import { useAuth } from '@/hooks/use-auth'
import {
  BoardCardsMessageType,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import type { Card } from '@/types'
import type { CanvasCard, NewNote, Point } from '@/utils/canvas/types'

type AddedNote = NewNote & Point & { createdAt: Date }

/**
 * Notes this person has just added. They are on the canvas right away and saved
 * in the background. Kept apart from the board's cards, so loading those again
 * can't lose one that isn't saved yet.
 */
export function useNewNotes() {
  const { user } = useAuth()
  const dispatch = useBoardCardsDispatch()

  const showSaved = useCallback(
    (cards: Card[]) => {
      for (const card of cards) {
        dispatch({ type: BoardCardsMessageType.ADD_CARD, card })
      }
    },
    [dispatch],
  )
  const { items, add, retry } = useNoteOutbox<AddedNote>(showSaved)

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
