import { useEffect } from 'react'

/**
 * Hears of keys that nothing on the page has the focus for. Moving the canvas with
 * the mouse takes it from the note someone clicked before, for one.
 */
export function useKeysWithoutFocus(onKey: (key: string) => void) {
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.target === document.body) onKey(event.key)
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  })
}
