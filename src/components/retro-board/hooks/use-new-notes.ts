import { useCallback, useMemo } from 'react'
import { pick } from 'lodash'
import { v7 as uuidv7 } from 'uuid'
import { useNoteOutbox } from './use-note-outbox'
import { useAuth } from '@/hooks/use-auth'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import {
  BoardCardsMessageType,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { ANONYMOUS, NOTES_COLUMN } from '@/utils/canvas/constants'
import type { NewNotes } from './types'
import type { Card } from '@/types'
import type {
  CanvasCard,
  NewNote,
  NoteColor,
  Point,
} from '@/utils/canvas/types'

type AddedNote = NewNote & Point & { createdAt: Date }

/**
 * Notes this person has just added. They are on the canvas right away and saved
 * in the background. Kept apart from the board's cards, so loading those again
 * can't lose one that isn't saved yet, and neither can a switch to the columns.
 */
export function useNewNotes(): NewNotes {
  const { user } = useAuth()
  const { settings } = useBoardSettings()
  const isAnonymous = settings.canvas.subsettings.anonymous.enabled
  const dispatch = useBoardCardsDispatch()

  const showSaved = useCallback(
    (cards: Card[]) => {
      for (const card of cards) {
        dispatch({ type: BoardCardsMessageType.ADD_CARD, card })
        // It may have come with what everyone else gets, which for an anonymous
        // note doesn't say that it is this person's.
        dispatch({
          type: BoardCardsMessageType.UPDATE_CARD,
          cardId: card.id,
          patch: { creatorId: user.id },
        })
      }
    },
    [dispatch, user.id],
  )
  const { items, hasFailed, add, retry } = useNoteOutbox<AddedNote>(showSaved)

  const addNotes = useCallback(
    (contents: string[], spots: Point[], color?: NoteColor) =>
      add(
        contents.map((content, i) => ({
          id: uuidv7(),
          content,
          createdAt: new Date(),
          isAnonymous,
          color,
          ...spots[i],
        })),
      ),
    [add, isAnonymous],
  )

  const unsaved = useMemo(
    () =>
      items.map(({ value, hasFailed }): CanvasCard => ({
        ...pick(value, 'id', 'content', 'createdAt', 'color'),
        column: NOTES_COLUMN,
        createdBy: value.isAnonymous ? ANONYMOUS : user.name,
        at: pick(value, 'x', 'y'),
        unsaved: hasFailed ? 'failed' : 'saving',
      })),
    [items, user.name],
  )

  return { unsaved, hasFailed, addNotes, retry }
}
