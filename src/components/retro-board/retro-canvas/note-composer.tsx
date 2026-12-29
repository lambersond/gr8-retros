import { useState } from 'react'
import { NoteBox } from './note-box'
import { useLeftover } from './use-leftover'
import { MAX_NOTE_LENGTH } from '@/utils/canvas/constants'
import { cardSize } from '@/utils/canvas/layout'
import {
  canPaste,
  describeProblem,
  toFittingNotes,
  toPastedNotes,
} from '@/utils/canvas/pasted-notes'
import type { NoteComposerProps } from './types'

/**
 * The box a new note is typed in, right where it will be. It stays open for the
 * next one, so a lot of notes can be added without leaving the keyboard. What is
 * in it when it is left, or goes away with the canvas, is added too.
 */
export function NoteComposer({
  isAnonymous,
  onAdd,
  onResize,
  onClose,
  ...props
}: Readonly<NoteComposerProps>) {
  const [draft, setDraft] = useState('')
  // A pasted list with too much in it.
  const [refused, setRefused] = useState<string[]>([])
  const note = draft.trim()
  const isTooLong = note.length > MAX_NOTE_LENGTH

  // In parts if it has to be.
  const forgetLeftover = useLeftover(() => {
    if (note) onAdd(toFittingNotes(note))
  })

  const change = (text: string) => {
    setRefused([])
    setDraft(text)
    onResize(cardSize(text).height)
  }

  const close = (content?: string) => {
    forgetLeftover()
    onClose(content)
  }

  const add = () => {
    if (isTooLong) return
    if (!note) return close()
    setDraft('')
    onAdd([note])
  }

  const handlePaste = (event: React.ClipboardEvent) => {
    const notes = toPastedNotes(event.clipboardData.getData('text'))
    // A single line, or anything in a note that was already begun, is just text.
    if (notes.length < 2 || note) return
    event.preventDefault()
    const isAllowed = canPaste(notes)
    setRefused(isAllowed ? [] : notes)
    if (isAllowed) onAdd(notes)
  }

  return (
    <NoteBox
      {...props}
      label='New note'
      placeholder='Type a note, or paste a list'
      hint={`Enter adds it${isAnonymous ? ', without your name' : ''}`}
      problem={describeProblem(refused.length > 0 ? refused : [note])}
      text={draft}
      onChange={change}
      onEnter={add}
      onEscape={() => {
        // It stays open on an empty canvas.
        change('')
        close()
      }}
      onLeave={() => {
        if (!isTooLong) close(note)
      }}
      onPaste={handlePaste}
    />
  )
}
