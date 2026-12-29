import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Does this when the component goes away, unless it is told to `forget` it.
 * Nothing says so when a focused field is removed, as it is when everyone goes to
 * the columns, and what was typed in it shouldn't be lost.
 */
export function useLeftover(finish: () => void) {
  const finishRef = useRef(finish)
  useLayoutEffect(() => {
    finishRef.current = finish
  })
  useEffect(() => () => finishRef.current(), [])

  const forget = () => {
    finishRef.current = () => {}
  }
  return forget
}
