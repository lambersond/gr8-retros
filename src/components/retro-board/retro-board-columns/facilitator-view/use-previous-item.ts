import { useEffect, useRef, useState } from 'react'
import { findPreviousItem, getItemId } from './utils'
import type { FacilitatorItem } from './types'

/**
 * The item to go back to: the one that was most recently at the front of the
 * queue and has since been discussed or skipped. Remembered by this tab, from
 * what it saw at the front, so it works no matter who moved the group on.
 */
export function usePreviousItem(
  items: FacilitatorItem[],
  queue: FacilitatorItem[],
) {
  const [shownIds, setShownIds] = useState<string[]>([])
  const topId = queue[0] ? getItemId(queue[0]) : undefined
  const prevTopIdRef = useRef(topId)

  useEffect(() => {
    const prevId = prevTopIdRef.current
    prevTopIdRef.current = topId
    if (!prevId || prevId === topId) return
    setShownIds(ids => [...ids.filter(id => id !== prevId), prevId])
  }, [topId])

  return findPreviousItem(shownIds, items, queue)
}
