import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Whether the code to add notes from a phone is shown, and its button.
 * `onToggle` is called once the canvas has its new width.
 */
export function usePhonePanel(onToggle: () => void) {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  return {
    id,
    buttonRef,
    isOpen,
    toggle: () => {
      flushSync(() => setIsOpen(!isOpen))
      onToggle()
    },
    close: () => {
      setIsOpen(false)
      buttonRef.current?.focus()
    },
  }
}
