import { useEffect, useRef, useState } from 'react'

const getFocused = () => document.activeElement as HTMLElement | null

/** Moves the focus into a dialog, and back to where it was once that is gone. */
export function useDialogFocus() {
  const dialogRef = useRef<HTMLDivElement>(null)
  // Before anything in it takes the focus for itself.
  const [opener] = useState(getFocused)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    let returnTo = opener
    const focused = getFocused()
    const start = focused && dialog.contains(focused) ? focused : dialog
    start.focus()
    // A menu it was opened from gives the focus back to its button after this.
    queueMicrotask(() => {
      if (dialog.contains(getFocused())) return
      returnTo = getFocused()
      start.focus()
    })

    return () => {
      // Not while it is still there, as when React runs this twice to test it.
      if (!dialog.isConnected && returnTo?.isConnected) returnTo.focus()
    }
  }, [opener])

  return dialogRef
}
