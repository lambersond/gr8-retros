import { useState } from 'react'
import { v7 as uuidv7 } from 'uuid'
import { useNoteOutbox } from '../hooks/use-note-outbox'
import type { MyNote } from './types'
import type { NewNote } from '@/utils/canvas/types'

/** The notes sent from this page since it was opened, the latest first. */
export function useMyNotes(isAnonymous: boolean) {
  const { items, hasFailed, add, retry } = useNoteOutbox()
  const [notes, setNotes] = useState<NewNote[]>([])

  const send = (contents: string[]) => {
    const added = contents.map(content => ({
      id: uuidv7(),
      content,
      isAnonymous,
    }))
    setNotes(earlier => [...added.toReversed(), ...earlier])
    add(added)
  }

  const withStatus = ({ id, content }: NewNote): MyNote => {
    const unsent = items.find(item => item.value.id === id)
    if (!unsent) return { id, content, status: 'sent' }
    return { id, content, status: unsent.hasFailed ? 'failed' : 'sending' }
  }

  return {
    notes: notes.map(note => withStatus(note)),
    hasFailed,
    send,
    retry,
  }
}
