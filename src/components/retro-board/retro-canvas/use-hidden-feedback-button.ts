import { useEffect } from 'react'

type FeedbackWidget = { hideButton?: () => void; showButton?: () => void }

// Put there by the script in src/app/layout.tsx, once that has loaded.
const getWidget = () => (globalThis as { $sleek?: FeedbackWidget }).$sleek ?? {}

/** Takes the floating feedback button off the screen while this is on it. */
export function useHiddenFeedbackButton() {
  useEffect(() => {
    const hide = () => getWidget().hideButton?.()
    hide()
    // It may not be there yet.
    document.addEventListener('sleek:build_button', hide)

    return () => {
      document.removeEventListener('sleek:build_button', hide)
      getWidget().showButton?.()
    }
  }, [])
}
