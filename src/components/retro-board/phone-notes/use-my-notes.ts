import { useState } from 'react'
import { v7 as uuidv7 } from 'uuid'
import { useNoteOutbox } from '../hooks/use-note-outbox'
import type { MyNote } from './types'

type Note = Omit<MyNote, 'status'>

/** The notes sent from this page since it was opened, the latest first. */
export function useMyNotes() {
  const { items, hasFailed, add, retry } = useNoteOutbox<Note>()
  const [notes, setNotes] = useState<Note[]>([])

  const send = (contents: string[]) => {
    const added = contents.map(content => ({ id: uuidv7(), content }))
    setNotes(earlier => [...added.toReversed(), ...earlier])
    add(added)
  }

  const withStatus = (note: Note): MyNote => {
    const unsent = items.find(item => item.value.id === note.id)
    if (!unsent) return { ...note, status: 'sent' }
    return { ...note, status: unsent.hasFailed ? 'failed' : 'sending' }
  }

  return {
    notes: notes.map(note => withStatus(note)),
    hasFailed,
    send,
    retry,
  }
}
