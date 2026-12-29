import { useMemo, useState } from 'react'
import { NoteBox } from './note-box'
import { useLeftover } from './use-leftover'
import { describeProblem, toFittingNotes } from '@/utils/canvas/pasted-notes'
import type { NoteEditorProps } from './types'

/**
 * A note someone wrote before and is changing now. That is saved when they leave
 * it, or it goes away with the canvas. Left empty, it stays as it was.
 */
export function NoteEditor({
  box,
  content,
  onSave,
  onChange,
  onClose,
  ...props
}: Readonly<NoteEditorProps>) {
  // Not what it says by now, which can be something this person changed it to on
  // another device.
  const [before] = useState(content)
  const [text, setText] = useState(content)
  const note = text.trim()
  const isChanged = !!note && note !== before
  const problem = isChanged ? describeProblem([note]) : undefined

  // Whenever anything on the canvas changes there is a new one, and that would
  // take the focus from the emoji.
  const { x, y, width, height } = box
  const stableBox = useMemo(
    () => ({ x, y, width, height }),
    [x, y, width, height],
  )

  const forget = useLeftover(() => {
    // As much of it as fits: too long, it only goes away along with the canvas.
    if (isChanged) onSave(toFittingNotes(note)[0])
  })

  return (
    <NoteBox
      {...props}
      box={stableBox}
      label='Edit note'
      hint='Enter saves it'
      problem={problem}
      text={text}
      onChange={next => {
        setText(next)
        onChange(next)
      }}
      onEnter={() => {
        if (!problem) onClose(true)
      }}
      onEscape={() => {
        forget()
        onClose(true)
      }}
      onLeave={() => {
        if (!problem) onClose(false)
      }}
    />
  )
}
