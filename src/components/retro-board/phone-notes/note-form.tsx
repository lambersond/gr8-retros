import { useEffect, useId, useRef, useState } from 'react'
import { isComposing } from '../is-composing'
import { describeProblem, toPastedNotes } from '@/utils/canvas/pasted-notes'
import type { NoteFormProps } from './types'

export function NoteForm({ draft, onChange, onSend }: Readonly<NoteFormProps>) {
  const id = useId()
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const notes = toPastedNotes(draft)
  const problem = describeProblem(notes)

  // The box is there before the script that goes with it, which can take a while
  // on a phone. React doesn't know what was typed by then, and the browser would
  // send the form its own way.
  const [isReady, setIsReady] = useState(false)
  useEffect(() => {
    setIsReady(true)
    const typed = fieldRef.current?.value
    if (typed) onChange(typed)
  }, [onChange])

  const send = () => {
    if (notes.length === 0) fieldRef.current?.focus()
    else if (!problem) onSend(notes)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || isComposing(event)) return
    event.preventDefault()
    send()
  }

  return (
    <form
      className='flex flex-col gap-2'
      onSubmit={event => {
        event.preventDefault()
        send()
      }}
    >
      <label htmlFor={id} className='font-semibold'>
        Add a note
      </label>
      {/* Smaller text than this makes an iPhone zoom in on it. */}
      <textarea
        id={id}
        ref={fieldRef}
        aria-describedby={`${id}-hint`}
        enterKeyHint='send'
        rows={4}
        value={draft}
        onChange={event => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        className='w-full resize-none rounded-md border border-border-dark bg-card p-3 text-base text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary'
      />
      <p id={`${id}-hint`} className='text-sm text-text-secondary'>
        {problem ? (
          <span role='alert' className='font-semibold text-danger'>
            {problem}
          </span>
        ) : (
          'Paste a list to send a note for each line.'
        )}
      </p>
      <button
        type='submit'
        disabled={!isReady}
        // Leaves the focus where it is, so the phone's keyboard stays open.
        onMouseDown={event => event.preventDefault()}
        className='cursor-pointer rounded-md bg-primary/85 py-3 text-base font-semibold text-text-primary hover:bg-primary'
      >
        Send
      </button>
    </form>
  )
}
