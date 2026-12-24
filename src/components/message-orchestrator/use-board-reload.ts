import { useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ABLY_RECONNECTED_EVENT } from '@/providers/ably'
import {
  BoardSettingsMessageType,
  useBoardSettingsDispatch,
} from '@/providers/retro-board/board-settings'
import {
  BoardCardsInternalActionType,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import {
  BoardColumnsMessageType,
  useBoardColumnsDispatch,
} from '@/providers/retro-board/columns'
import { boardService } from '@/server/board'
import { reportIssue } from '@/utils/telemetry'
import type { Board } from '@/types'

const MAX_TRIES = 5
const RETRY_DELAY_MS = 1000

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Gets the whole board again after this tab was offline: whatever happened in
 * the meantime was never sent to it. Returns what to call for every message.
 */
export function useBoardReload(boardId: string) {
  const router = useRouter()
  const dispatchSettings = useBoardSettingsDispatch()
  const dispatchColumns = useBoardColumnsDispatch()
  const dispatchCards = useBoardCardsDispatch()
  const messagesRef = useRef(0)

  const show = useCallback(
    (board: Board) => {
      dispatchSettings({
        type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
        payload: board.settings,
      })
      dispatchSettings({
        type: BoardSettingsMessageType.UPDATE_BOARD_NAME,
        payload: { name: board.name || board.id },
      })
      dispatchColumns({
        type: BoardColumnsMessageType.UPDATE_COLUMNS,
        columns: board.settings.columns,
      })
      dispatchCards({ type: BoardCardsInternalActionType.RESYNC_CARDS, board })
    },
    [dispatchSettings, dispatchColumns, dispatchCards],
  )

  const reload = useCallback(async () => {
    for (let tries = 1; tries <= MAX_TRIES; tries++) {
      const heard = messagesRef.current
      try {
        const { board } = await boardService.getBoardById(boardId)
        // No longer theirs to open. The server has another screen for that.
        if (!board) return router.refresh()
        // A change that came in while waiting may not be in what came back.
        const isLatest = messagesRef.current === heard
        if (isLatest || tries === MAX_TRIES) {
          return show(board as unknown as Board)
        }
      } catch {
        await wait(RETRY_DELAY_MS * tries)
      }
    }
    reportIssue('board_reload_failed')
  }, [boardId, router, show])

  useEffect(() => {
    globalThis.addEventListener(ABLY_RECONNECTED_EVENT, reload)
    return () => globalThis.removeEventListener(ABLY_RECONNECTED_EVENT, reload)
  }, [reload])

  return useCallback(() => {
    messagesRef.current += 1
  }, [])
}
