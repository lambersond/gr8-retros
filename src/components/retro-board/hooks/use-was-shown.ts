import { useEffect, useState } from 'react'
import type { Board } from '@/types'

const shownBoards = new WeakSet<Board>()

/**
 * Whether this very copy of a board was on the screen before. The browser's back
 * and forward buttons bring back the page as it was first loaded, where a link
 * loads it anew.
 */
export function useWasShown(board: Board) {
  const [wasShown] = useState(() => shownBoards.has(board))

  useEffect(() => {
    shownBoards.add(board)
  }, [board])

  return wasShown
}
