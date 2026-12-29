import { use, useEffect, useRef } from 'react'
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
import { CARD_FOOTER, CARD_PADDING } from '@/utils/canvas/constants'
import type { NoteBoxProps } from './types'

/**
 * A note someone is typing, right where it is on the canvas. Its color and the
 * emoji are at the bottom of the canvas, clear of the text.
 */
export function NoteBox({
  box,
  look,
  label,
  placeholder,
  hint,
  problem,
  text,
  toolsSlot,
  isColorPicked,
  isHeld = false,
  onPickColor,
  onChange,
  onEnter,
  onEscape,
  onLeave,
  onPaste,
}: Readonly<NoteBoxProps>) {
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  // Not with `autoFocus`, which scrolls, as the canvas moves by itself.
  const focus = () => fieldRef.current?.focus({ preventScroll: true })

  // Goes on after what it says already.
  useEffect(() => {
    fieldRef.current?.setSelectionRange(text.length, text.length)
  }, [])

  // Again when it moves, and once any dialog is out of the way: people get one on
  // their first visit.
  const dialogs = Object.values(use(ModalStateCtx) ?? {})
  const isInFront = !isHeld && !dialogs.some(dialog => dialog?.open)
  useEffect(() => {
    if (isInFront) focus()
  }, [isInFront, box])

  const putIn = (text: string, caret: number) => {
    flushSync(() => onChange(text))
    focus()
    fieldRef.current?.setSelectionRange(caret, caret)
  }
  const emoji = useEmojiCompletion({ onApply: putIn })

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isComposing(event) || emoji.handleKeyDown(event)) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      onEnter()
    }
    if (event.key === 'Escape') onEscape()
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
    if (!isStillHere) onLeave()
  }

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
          aria-label={label}
          placeholder={placeholder}
          enterKeyHint='enter'
          value={text}
          onChange={event => {
            onChange(event.target.value)
            void emoji.handleInput(event.target)
          }}
          onKeyDown={handleKeyDown}
          onPaste={onPaste}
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
            hint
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
            label={label}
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
