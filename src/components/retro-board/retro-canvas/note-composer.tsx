import { use, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isComposing } from '../is-composing'
import { ModalStateCtx } from '@/hooks/modal-contexts'
import {
  CARD_FOOTER,
  CARD_PADDING,
  LINE_HEIGHT,
  MAX_NOTE_LENGTH,
} from '@/utils/canvas/constants'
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
  box,
  look,
  isAnonymous,
  onAdd,
  onResize,
  onClose,
}: Readonly<NoteComposerProps>) {
  const [draft, setDraft] = useState('')
  // A pasted list with too much in it.
  const [refused, setRefused] = useState<string[]>([])
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const note = draft.trim()
  const isTooLong = note.length > MAX_NOTE_LENGTH

  // Again when it moves, and once any dialog is out of the way: people get one on
  // their first visit. Not with `autoFocus`, which scrolls, as the canvas moves
  // by itself.
  const dialogs = Object.values(use(ModalStateCtx) ?? {})
  const isInFront = !dialogs.some(dialog => dialog?.open)
  useEffect(() => {
    if (isInFront) fieldRef.current?.focus({ preventScroll: true })
  }, [isInFront, box])

  const change = (text: string) => {
    setRefused([])
    setDraft(text)
    onResize(cardSize(text).height)
  }

  // Nothing says so when a focused field is removed, as it is when everyone goes
  // to the columns. What was typed is still added, in parts if it has to be.
  const leftoverRef = useRef(() => {})
  useLayoutEffect(() => {
    leftoverRef.current = () => {
      if (note) onAdd(toFittingNotes(note))
    }
  })
  useEffect(() => () => leftoverRef.current(), [])

  const close = (content?: string) => {
    leftoverRef.current = () => {}
    onClose(content)
  }

  const add = () => {
    if (isTooLong) return
    if (!note) return close()
    setDraft('')
    onAdd([note])
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (isComposing(event)) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      add()
    }
    if (event.key === 'Escape') {
      // It stays open on an empty canvas.
      change('')
      close()
    }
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

  const problem = describeProblem(refused.length > 0 ? refused : [note])

  return (
    <div
      className='nodrag nopan pointer-events-auto absolute z-10 rounded-md border border-l-4 text-sm shadow-card-hover ring-3 ring-primary'
      style={{
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: box.width,
        height: box.height,
        padding: `${CARD_PADDING - 1}px ${CARD_PADDING - 1}px 0 ${CARD_PADDING - 4}px`,
        color: look.text,
        backgroundColor: look.titleBg,
        borderColor: look.titleText,
      }}
    >
      <textarea
        ref={fieldRef}
        aria-label='New note'
        placeholder='Type a note'
        enterKeyHint='enter'
        value={draft}
        onChange={event => change(event.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={event => {
          // Not when it is the window that was left, to look something up.
          const isStillFocused = document.activeElement === event.target
          if (!isStillFocused && !isTooLong) close(note)
        }}
        className='block w-full resize-none overflow-hidden wrap-anywhere outline-none'
        style={{
          height: box.height - CARD_FOOTER - 2 * CARD_PADDING,
          lineHeight: `${LINE_HEIGHT}px`,
        }}
      />
      <p
        className='truncate text-xs'
        style={{ color: look.titleText, lineHeight: `${CARD_FOOTER}px` }}
      >
        {problem ? (
          <span role='alert' className='font-semibold text-danger'>
            {problem}
          </span>
        ) : (
          `Enter adds it${isAnonymous ? ', without your name' : ''}`
        )}
      </p>
    </div>
  )
}
