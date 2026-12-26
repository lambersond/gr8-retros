import { useCallback, useEffect, useRef, useState } from 'react'
import { useChannel } from 'ably/react'
import { useRouter } from 'next/navigation'
import { ABLY_RECONNECTED_EVENT } from '@/providers/ably'
import { boardService } from '@/server/board'
import type { NotesBoard } from './types'

const MAX_TRIES = 3
const RETRY_DELAY_MS = 1000

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Keeps up with the board switching to its columns and back to the canvas, also
 * after this phone was offline.
 * It only listens: whoever has the board open on a laptop isn't counted twice.
 */
export function useNotesBoard(initial: NotesBoard) {
  const [board, setBoard] = useState(initial)
  const { refresh } = useRouter()
  const { id } = initial
  const latestRef = useRef(0)

  const check = useCallback(async () => {
    const current = ++latestRef.current
    for (let tries = 1; tries <= MAX_TRIES; tries++) {
      try {
        const opened = await boardService.getBoardForNotes(id)
        // Asked again meanwhile, and answers can come in any order.
        if (latestRef.current !== current) return
        const latest = opened?.board
        // Deleted, or no longer theirs to open: the server has a screen for that.
        // Not for anything else. When it can't load, Next.js opens the page anew,
        // and what was typed is gone.
        if (!latest) return refresh()
        return setBoard(latest)
      } catch {
        await wait(RETRY_DELAY_MS * tries)
      }
    }
  }, [id, refresh])

  const { channel } = useChannel({ channelName: id }, ({ data }) => {
    if (data?.type === 'BOARD_CHANGED') void check()
  })

  // It may have switched by now: before this phone was listening, or when someone
  // comes back here from the board. The browser then shows an old copy.
  useEffect(() => {
    void channel.whenState('attached').then(check)
  }, [channel, check])

  useEffect(() => {
    globalThis.addEventListener(ABLY_RECONNECTED_EVENT, check)
    return () => globalThis.removeEventListener(ABLY_RECONNECTED_EVENT, check)
  }, [check])

  return { board, check }
}
