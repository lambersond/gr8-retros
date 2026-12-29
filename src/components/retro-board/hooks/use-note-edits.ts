import { useCallback, useEffect, useRef, useState } from 'react'
import { isEmpty, omit, omitBy, some } from 'lodash'
import { useUnsaved } from './use-unsaved'
import {
  BoardCardsMessageType,
  useBoardCards,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { saveJson } from '@/utils/save-json'
import { reportIssue } from '@/utils/telemetry'
import type { NoteEdits } from './types'
import type { NoteEdit } from '@/utils/canvas/types'

type Edits = Record<string, NoteEdit>

// The next ones wait for it, so a poor connection can't take forever to fail.
const TIMEOUT_MS = 20_000

/**
 * Changes what notes say, on this screen right away. `edited` is what isn't saved
 * yet. If that fails it stays, so what was typed isn't lost, until `retry`. It
 * also outlives a switch to the columns.
 */
export function useNoteEdits(): NoteEdits {
  const { cards } = useBoardCards()
  const dispatch = useBoardCardsDispatch()
  const [all, setAll] = useState<Edits>({})
  const allRef = useRef(all)
  // One after another: the last thing someone typed has to arrive last.
  const lastRef = useRef(Promise.resolve())
  const savedRef = useRef(cards)
  useEffect(() => {
    savedRef.current = cards
  }, [cards])

  const update = useCallback((change: (all: Edits) => Edits) => {
    allRef.current = change(allRef.current)
    setAll(allRef.current)
  }, [])

  const save = useCallback(
    (cardId: string, content: string) => {
      const mine: NoteEdit = { content }
      update(all => ({ ...all, [cardId]: mine }))
      // Unless there is a newer one by now.
      const finish = (change: (all: Edits) => Edits) =>
        update(all => (all[cardId] === mine ? change(all) : all))

      lastRef.current = lastRef.current.then(async () => {
        try {
          const signal = AbortSignal.timeout(TIMEOUT_MS)
          await saveJson('/api/card/edit', 'PUT', { cardId, content }, signal)
          const patch = { content }
          dispatch({ type: BoardCardsMessageType.UPDATE_CARD, cardId, patch })
          // The next one can fail before that is through.
          const card = { ...savedRef.current[cardId], ...patch }
          savedRef.current = { ...savedRef.current, [cardId]: card }
          finish(all => omit(all, cardId))
        } catch {
          reportIssue('save_failed', { source: 'CanvasNoteEdit' })
          const instead = savedRef.current[cardId]?.content
          finish(all => ({
            ...all,
            [cardId]: { content, hasFailed: true, instead },
          }))
        }
      })
    },
    [dispatch, update],
  )

  const retry = useCallback(() => {
    for (const [cardId, { content, hasFailed }] of Object.entries(
      allRef.current,
    )) {
      if (hasFailed) save(cardId, content)
    }
  }, [save])

  // There is nothing to save any more if the note is gone, or if this person has
  // changed it since then: in the columns or on another device.
  useEffect(() => {
    const isOver = ({ hasFailed, instead }: NoteEdit, cardId: string) =>
      !cards[cardId] || (!!hasFailed && cards[cardId].content !== instead)
    if (some(all, isOver)) update(all => omitBy(all, isOver))
  }, [all, cards, update])

  const hasFailed = some(all, 'hasFailed')
  useUnsaved({ hasUnsaved: !isEmpty(all), hasFailed, retry })

  const edit = (cardId: string, content: string) => {
    const isSaving = all[cardId] && !all[cardId].hasFailed
    // It is as it was, so there is nothing to save any more.
    if (!isSaving && content === cards[cardId]?.content) {
      update(all => omit(all, cardId))
    } else save(cardId, content)
  }

  return { edited: all, hasFailed, edit, retry }
}
