import { useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ABLY_RECONNECTED_EVENT } from '@/providers/ably'
import { useBoardMemberships } from '@/providers/board-memberships'
import { useBoardAccessRequests } from '@/providers/retro-board/board-access-requests'
import {
  BoardSettingsMessageType,
  useBoardSettingsDispatch,
} from '@/providers/retro-board/board-settings'
import {
  BoardCardsInternalActionType,
  useBoardCards,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import {
  BoardColumnsMessageType,
  useBoardColumnsDispatch,
} from '@/providers/retro-board/columns'
import { boardService } from '@/server/board'
import { reportIssue } from '@/utils/telemetry'
import type { Board } from '@/types'

const MAX_QUICK_TRIES = 5
const MAX_FAILURES = 5
const RETRY_DELAY_MS = 1000

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Gets the whole board again after this tab was offline, as whatever happened in
 * the meantime was never sent to it, and when everyone switches to the canvas or
 * back, or the quad chart changes. This is the only way for those: a message with
 * the settings can be older than that. `noteMessage` has to hear of every message.
 */
export function useBoardReload(boardId: string) {
  const router = useRouter()
  const dispatchSettings = useBoardSettingsDispatch()
  const dispatchColumns = useBoardColumnsDispatch()
  const dispatchCards = useBoardCardsDispatch()
  const { fetchBoards } = useBoardMemberships()
  const { refetch: fetchAccessRequests } = useBoardAccessRequests()
  const messagesRef = useRef(0)
  const latestRef = useRef(0)
  const cards = useBoardCards()
  const cardsRef = useRef(cards)

  useEffect(() => {
    cardsRef.current = cards
  }, [cards])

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
      void fetchAccessRequests()
    },
    [dispatchSettings, dispatchColumns, dispatchCards, fetchAccessRequests],
  )

  // It was deleted. Not `refresh`: loading its page would make it again.
  const leave = useCallback(() => {
    fetchBoards(true)
    router.push('/')
  }, [fetchBoards, router])

  const reload = useCallback(async () => {
    latestRef.current += 1
    const current = latestRef.current
    let failures = 0
    for (let tries = 1; failures < MAX_FAILURES; tries++) {
      const heard = messagesRef.current
      const shown = cardsRef.current
      try {
        const opened = await boardService.getOpenBoardAgain(boardId)
        // A newer one took over. Side by side, each would take what the other
        // shows for a change, and they would never stop.
        if (latestRef.current !== current) return
        if (!opened) return leave()
        const { board } = opened
        // No longer theirs to open. The server has another screen for that.
        if (!board) return router.refresh()
        // A change that came in while waiting, or that this person made, may not be
        // in what came back. With a lot going on this is shown all the same, and
        // what it lacks is there the next time.
        const isLatest =
          messagesRef.current === heard && cardsRef.current === shown
        const isOverdue = tries >= MAX_QUICK_TRIES
        if (isLatest || isOverdue) show(board as unknown as Board)
        if (isLatest) return
        if (isOverdue) await wait(RETRY_DELAY_MS)
      } catch {
        failures += 1
        await wait(RETRY_DELAY_MS * failures)
      }
    }
    reportIssue('board_reload_failed')
  }, [boardId, router, show, leave])

  useEffect(() => {
    globalThis.addEventListener(ABLY_RECONNECTED_EVENT, reload)
    return () => globalThis.removeEventListener(ABLY_RECONNECTED_EVENT, reload)
  }, [reload])

  const noteMessage = useCallback(() => {
    messagesRef.current += 1
  }, [])

  return { reload, noteMessage }
}
