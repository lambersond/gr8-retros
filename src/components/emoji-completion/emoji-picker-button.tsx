'use client'

import { useRef, useState } from 'react'
import {
  useFloating,
  useDismiss,
  useMergeRefs,
  useInteractions,
  offset,
  flip,
  shift,
  autoUpdate,
  FloatingPortal,
} from '@floating-ui/react'
import dynamic from 'next/dynamic'
import type { EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react'

// Only types may be imported from it above: a value, even one of its enums,
// brings the whole picker along with every form.
const EmojiPicker = dynamic(() => import('emoji-picker-react'), { ssr: false })

type Props = {
  onEmojiSelect: (emoji: string) => void
  children?: React.ReactNode
  id?: string
  className?: string
}

export function EmojiPickerButton({
  onEmojiSelect,
  children,
  id,
  className,
}: Readonly<Props>) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    // Its search field, which had the focus, goes away.
    buttonRef.current?.focus()
  }
  const toggle = () => (open ? close() : setOpen(true))

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: isOpen => (isOpen ? setOpen(true) : close()),
    placement: 'top-end',
    whileElementsMounted: autoUpdate,
    middleware: [offset(4), flip({ padding: 8 }), shift({ padding: 8 })],
  })

  const ref = useMergeRefs([refs.setReference, buttonRef])
  const dismiss = useDismiss(context)
  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss])

  return (
    <>
      <button
        id={id}
        ref={ref}
        type='button'
        aria-label='Insert emoji'
        aria-haspopup='dialog'
        aria-expanded={open}
        className={
          className ??
          'flex items-center justify-center rounded-md p-1 text-text-secondary hover:text-text-primary hover:bg-hover'
        }
        {...getReferenceProps({
          onMouseDown: e => {
            e.preventDefault()
            toggle()
          },
          // Only by keyboard: a click has toggled it already.
          onClick: e => {
            if (e.detail === 0) toggle()
          },
        })}
      >
        {children ?? <span className='text-lg leading-none'>😀</span>}
      </button>
      {open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className='z-1500'
            {...getFloatingProps({
              // A press that leaves the search field would end what is typed.
              onMouseDown: e => {
                if (!(e.target instanceof HTMLInputElement)) e.preventDefault()
              },
            })}
          >
            <EmojiPicker
              theme={'auto' as Theme}
              emojiStyle={'native' as EmojiStyle}
              height={350}
              width={300}
              searchDisabled={false}
              skinTonesDisabled
              previewConfig={{ showPreview: false }}
              lazyLoadEmojis
              onEmojiClick={(emojiData: EmojiClickData) => {
                onEmojiSelect(emojiData.emoji)
                setOpen(false)
              }}
            />
          </div>
        </FloatingPortal>
      )}
    </>
  )
}
