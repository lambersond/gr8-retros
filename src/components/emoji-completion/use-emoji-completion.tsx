import { useCallback, useRef, useState, type KeyboardEvent } from 'react'
import { getCaretRect } from './get-caret-rect'
import type { EmojiMatch } from './emoji-data'

// Fetched once someone types a shortcode: it is a long list.
const loadEmojis = () => import('./emoji-data')

// `:` preceded by start-of-string or whitespace, then shortcode chars. Two of
// them, or Enter after a `:D` would pick an emoji.
const OPENING_RE = /(^|\s):([\p{L}\p{N}_+-]{2,})$/u
const CLOSING_RE = /(^|\s):([\p{L}\p{N}_+-]+):$/u

type State = {
  open: boolean
  matches: EmojiMatch[]
  selectedIndex: number
  shortcodeStart: number
}

const CLOSED: State = {
  open: false,
  matches: [],
  selectedIndex: 0,
  shortcodeStart: 0,
}

type Options = {
  onApply: (newValue: string, caret: number) => void
}

export function useEmojiCompletion({ onApply }: Options) {
  const [state, setState] = useState<State>(CLOSED)
  const caretRectRef = useRef<DOMRect>(DOMRect.fromRect())

  const close = useCallback(() => setState(s => (s.open ? CLOSED : s)), [])

  const handleInput = useCallback(
    async (element: HTMLTextAreaElement | HTMLInputElement) => {
      const { value } = element
      const caret = element.selectionStart ?? 0
      const before = value.slice(0, caret)
      const closing = CLOSING_RE.exec(before)
      const opening = OPENING_RE.exec(before)
      if (!closing && !opening) return close()

      const { findUniqueMatch, searchEmojis } = await loadEmojis()
      // They typed on while it was on its way.
      if (element.value !== value || element.selectionStart !== caret) return

      // 1) Closing colon → try unique auto-replace
      if (closing) {
        const shortcode = closing[2]
        const unique = findUniqueMatch(shortcode)
        if (unique) {
          const shortcodeLen = closing[0].length - closing[1].length // `:word:`
          const replaceStart = caret - shortcodeLen
          const newValue =
            value.slice(0, replaceStart) + unique.char + value.slice(caret)
          const newCaret = replaceStart + unique.char.length
          onApply(newValue, newCaret)
          setState(CLOSED)
          return
        }
      }

      // 2) Opening `:word` → show suggestions
      if (opening) {
        const shortcode = opening[2]
        const matches = searchEmojis(shortcode)
        if (matches.length > 0) {
          const shortcodeStart = caret - shortcode.length - 1 // index of `:`
          caretRectRef.current = getCaretRect(element, caret)
          setState({
            open: true,
            matches,
            selectedIndex: 0,
            shortcodeStart,
          })
          return
        }
      }

      close()
    },
    [onApply, close],
  )

  const apply = useCallback(
    (emoji: EmojiMatch, element: HTMLTextAreaElement | HTMLInputElement) => {
      const { value } = element
      const caret = element.selectionStart ?? 0
      const newValue =
        value.slice(0, state.shortcodeStart) + emoji.char + value.slice(caret)
      const newCaret = state.shortcodeStart + emoji.char.length
      onApply(newValue, newCaret)
      setState(CLOSED)
    },
    [onApply, state.shortcodeStart],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>): boolean => {
      if (!state.open || state.matches.length === 0) return false

      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault()
          setState(s => ({
            ...s,
            selectedIndex: (s.selectedIndex + 1) % s.matches.length,
          }))
          return true
        }
        case 'ArrowUp': {
          e.preventDefault()
          setState(s => ({
            ...s,
            selectedIndex:
              (s.selectedIndex - 1 + s.matches.length) % s.matches.length,
          }))
          return true
        }
        case 'Enter':
        case 'Tab': {
          e.preventDefault()
          apply(state.matches[state.selectedIndex], e.currentTarget)
          return true
        }
        case 'Escape': {
          e.preventDefault()
          close()
          return true
        }
        default: {
          return false
        }
      }
    },
    [apply, close, state.matches, state.open, state.selectedIndex],
  )

  const virtualRef = useRef({
    getBoundingClientRect: () => caretRectRef.current,
  })

  return {
    open: state.open,
    matches: state.matches,
    selectedIndex: state.selectedIndex,
    virtualRef,
    handleInput,
    handleKeyDown,
    apply,
    close,
  }
}
