import { use, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Smile } from 'lucide-react'
import { createPortal, flushSync } from 'react-dom'
import { isComposing } from '../is-composing'
import { NoteColors } from './note-colors'
import { NotePaper } from './note-paper'
import { Toolbar } from './toolbar'
import {
  EmojiPickerButton,
  EmojiSuggestions,
  insertAtCaret,
  useEmojiCompletion,
} from '@/components/emoji-completion'
import { ModalStateCtx } from '@/hooks/modal-contexts'
import {
  CARD_FOOTER,
  CARD_PADDING,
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
 * in it when it is left, or goes away with the canvas, is added too. Its color
 * and the emoji are at the bottom of the canvas, clear of the text.
 */
export function NoteComposer({
  box,
  look,
  isAnonymous,
  toolsSlot,
  isColorPicked,
  onPickColor,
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

  // Not with `autoFocus`, which scrolls, as the canvas moves by itself.
  const focus = () => fieldRef.current?.focus({ preventScroll: true })

  // Again when it moves, and once any dialog is out of the way: people get one on
  // their first visit.
  const dialogs = Object.values(use(ModalStateCtx) ?? {})
  const isInFront = !dialogs.some(dialog => dialog?.open)
  useEffect(() => {
    if (isInFront) focus()
  }, [isInFront, box])

  const change = (text: string) => {
    setRefused([])
    setDraft(text)
    onResize(cardSize(text).height)
  }

  const putIn = (text: string, caret: number) => {
    flushSync(() => change(text))
    focus()
    fieldRef.current?.setSelectionRange(caret, caret)
  }
  const emoji = useEmojiCompletion({ onApply: putIn })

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

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isComposing(event) || emoji.handleKeyDown(event)) return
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

  // Also hears of the tools and the emoji, wherever those are on the page.
  const handleBlur = (event: React.FocusEvent) => {
    const next = event.relatedTarget
    const isStillHere =
      // It is the window that was left, to look something up.
      document.activeElement === event.target ||
      next === fieldRef.current ||
      toolsSlot?.contains(next) ||
      !!next?.closest('[data-floating-ui-portal]')
    if (!isStillHere && !isTooLong) close(note)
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
      onBlur={handleBlur}
      className='nodrag nopan pointer-events-auto absolute z-10'
      style={{
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: box.width,
        height: box.height,
      }}
    >
      <NotePaper
        look={look}
        className='h-full outline-3 outline-offset-2 outline-primary'
      >
        <textarea
          ref={fieldRef}
          aria-label='New note'
          placeholder='Type a note, or paste a list'
          enterKeyHint='enter'
          value={draft}
          onChange={event => {
            change(event.target.value)
            void emoji.handleInput(event.target)
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          className='block w-full resize-none overflow-hidden wrap-anywhere outline-none placeholder:text-current/70'
          style={{ height: box.height - CARD_FOOTER - 2 * CARD_PADDING }}
        />
        <p
          className='truncate pr-3.5 text-xs'
          style={{ lineHeight: `${CARD_FOOTER}px` }}
        >
          {problem ? (
            <span role='alert' className='font-semibold'>
              {problem}
            </span>
          ) : (
            `Enter adds it${isAnonymous ? ', without your name' : ''}`
          )}
        </p>
      </NotePaper>
      {emoji.open && (
        <EmojiSuggestions
          matches={emoji.matches}
          selectedIndex={emoji.selectedIndex}
          virtualRef={emoji.virtualRef}
          onClose={emoji.close}
          onSelect={match =>
            fieldRef.current && emoji.apply(match, fieldRef.current)
          }
        />
      )}
      {toolsSlot &&
        createPortal(
          <Toolbar
            label='New note'
            // A click leaves the focus where it is, to go on typing. Not one in
            // the emoji picker, which can be searched.
            onMouseDown={event => {
              const isInside = event.currentTarget.contains(
                event.target as Node,
              )
              if (isInside) event.preventDefault()
            }}
            onKeyDown={event => {
              if (event.key !== 'Escape') return
              event.stopPropagation()
              focus()
            }}
          >
            {onPickColor && (
              <NoteColors
                paper={look.paper}
                isPicked={isColorPicked}
                onPick={color => {
                  onPickColor(color)
                  focus()
                }}
              />
            )}
            <EmojiPickerButton
              className='rounded-md p-1.5 cursor-pointer hover:bg-text-primary/10'
              onEmojiSelect={char =>
                fieldRef.current &&
                putIn(...insertAtCaret(fieldRef.current, char))
              }
            >
              <Smile aria-hidden className='size-5' />
            </EmojiPickerButton>
          </Toolbar>,
          toolsSlot,
        )}
    </div>
  )
}
