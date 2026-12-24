import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSave } from '@/hooks/use-save'

/**
 * Editing a group's name in place. What was typed is saved on Enter, on leaving
 * the field, and when the field goes away under the person typing, as it does
 * when the session moves on to voting. It stays in the field until it is saved.
 * A blank name keeps the old one.
 */
export function useGroupName(
  name: string,
  rename: (name: string) => Promise<void>,
) {
  const [draft, setDraft] = useState<string>()
  // Someone else, or AI, can name the group while the field is open.
  const openedWithRef = useRef(name)
  const { status, save, forget } = useSave('GroupName')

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
