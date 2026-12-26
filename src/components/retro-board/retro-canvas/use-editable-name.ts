import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSave } from '@/hooks/use-save'

/**
 * Editing the name of something on the canvas in place. What was typed is saved
 * on Enter, on leaving the field, and on leaving the canvas while it is open,
 * unless the groups turn into columns: it is gone by then. It stays in the field
 * until it is saved. A blank name keeps the old one.
 */
export function useEditableName(
  name: string,
  rename: (name: string) => Promise<void>,
) {
  const [draft, setDraft] = useState<string>()
  // Someone else, or AI, can name the group while the field is open.
  const openedWithRef = useRef(name)
  const { status, save, forget } = useSave('EditableName')

  const finish = () => {
    const typed = draft?.trim()
    if (!typed || typed === openedWithRef.current) return setDraft(undefined)
    void save(
      () => rename(typed),
      () => setDraft(undefined),
    )
  }

  // React fires no blur for a focused field that is removed.
  const finishRef = useRef(finish)
  useLayoutEffect(() => {
    finishRef.current = finish
  })
  useEffect(() => () => finishRef.current(), [])

  return {
    draft,
    hasFailed: status === 'failed',
    edit: () => {
      openedWithRef.current = name
      setDraft(name)
    },
    change: setDraft,
    finish,
    cancel: () => {
      forget()
      setDraft(undefined)
    },
  }
}
