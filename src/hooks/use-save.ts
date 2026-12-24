import { useRef, useState } from 'react'
import { reportIssue } from '@/utils/telemetry'

/**
 * Runs one save at a time and says how it is going, so what was typed can stay
 * on screen until it is saved. `source` names it when a failure is reported.
 */
export function useSave(source: string) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle')
  // The save on screen. Forgetting it disowns the one still running, so it
  // can't touch whatever is on screen by the time it finishes.
  const currentRef = useRef<object | undefined>(undefined)

  const forget = () => {
    currentRef.current = undefined
    setStatus('idle')
  }

  const save = async <T>(
    saving: () => Promise<T>,
    onSaved: (saved: T) => void,
  ) => {
    if (currentRef.current) return

    const current = {}
    currentRef.current = current
    setStatus('saving')
    let saved: T
    try {
      saved = await saving()
    } catch {
      reportIssue('save_failed', { source })
      if (currentRef.current !== current) return
      currentRef.current = undefined
      setStatus('failed')
      return
    }

    if (currentRef.current !== current) return
    forget()
    onSaved(saved)
  }

  return { status, save, forget }
}
