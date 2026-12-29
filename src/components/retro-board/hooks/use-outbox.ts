import { useCallback, useRef, useState } from 'react'
import type { Outgoing } from './types'

/**
 * Sends things in the order they were added, in batches, one request at a time,
 * so nobody has to wait for the last one before adding the next. `items` is what
 * isn't sent yet. What `send` rejects stays there, marked as failed, until
 * `retry`. Carries on when the component is gone.
 */
export function useOutbox<T>(
  send: (batch: T[]) => Promise<void>,
  maxPerBatch: number,
) {
  const [items, setItems] = useState<Outgoing<T>[]>([])
  const itemsRef = useRef(items)
  const isSendingRef = useRef(false)

  const update = useCallback(
    (change: (all: Outgoing<T>[]) => Outgoing<T>[]) => {
      itemsRef.current = change(itemsRef.current)
      setItems(itemsRef.current)
    },
    [],
  )

  const sendAll = useCallback(async () => {
    if (isSendingRef.current) return
    isSendingRef.current = true
    const next = () =>
      itemsRef.current.filter(item => !item.hasFailed).slice(0, maxPerBatch)

    for (let batch = next(); batch.length > 0; batch = next()) {
      const isSent = (item: Outgoing<T>) => batch.includes(item)
      try {
        await send(batch.map(item => item.value))
        update(all => all.filter(item => !isSent(item)))
      } catch {
        update(all =>
          all.map(item => (isSent(item) ? { ...item, hasFailed: true } : item)),
        )
      }
    }
    isSendingRef.current = false
  }, [send, maxPerBatch, update])

  const add = useCallback(
    (more: T[]) => {
      update(all => [
        ...all,
        ...more.map(value => ({ value, hasFailed: false })),
      ])
      void sendAll()
    },
    [update, sendAll],
  )

  const retry = useCallback(() => {
    // Not what is being sent now: as a new object it would be sent again.
    update(all =>
      all.map(item => (item.hasFailed ? { ...item, hasFailed: false } : item)),
    )
    void sendAll()
  }, [update, sendAll])

  /** Those that turn out to have arrived. */
  const drop = useCallback(
    (isDone: (value: T) => boolean) =>
      update(all => all.filter(item => !isDone(item.value))),
    [update],
  )

  return { items, add, retry, drop }
}
