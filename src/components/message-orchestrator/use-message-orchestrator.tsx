import { useChannel } from 'ably/react'
import { useBoardReload } from './use-board-reload'
import { useCheckOnArrival } from './use-check-on-arrival'
import { useInviteReload } from './use-invite-reload'
import { usePrivateCheck } from './use-private-check'
import { useBoardAccessRequestsMessageHandlers } from '@/providers/retro-board/board-access-requests'
import {
  BoardSettingsMessageType,
  useBoardSettingsMessageHandlers,
} from '@/providers/retro-board/board-settings'
import { useBoardCardsMessageHandlers } from '@/providers/retro-board/cards'
import { useBoardColumnsMessageHandlers } from '@/providers/retro-board/columns'
import type { WSMessage } from '@/types'

export function useMessageOrchestrator(boardId: string, mayBeOld: boolean) {
  const settingsMessageHandlers = useBoardSettingsMessageHandlers()
  const cardsMessageHandlers = useBoardCardsMessageHandlers()
  const columnsMessageHandlers = useBoardColumnsMessageHandlers()
  const accessRequestsMessageHandlers = useBoardAccessRequestsMessageHandlers()

  const { reload, noteMessage } = useBoardReload(boardId)
  const reloadForInvite = useInviteReload(reload)
  usePrivateCheck(reload)

  const handlers = {
    ...settingsMessageHandlers,
    ...cardsMessageHandlers,
    ...columnsMessageHandlers,
    ...accessRequestsMessageHandlers,
    // Everyone switches to the canvas or to the columns: see `canvas-service`.
    BOARD_CHANGED: reload,
    [BoardSettingsMessageType.CREATE_INVITATION_LINK]: reloadForInvite,
  }

  const onMessage = (msg: unknown) => {
    const { data } = msg as WSMessage<string, { type: string }>
    noteMessage()
    const handler = handlers[data.type as keyof typeof handlers]
    if (handler) {
      void handler(data)
    } else {
      console.warn(`No handler found for message type: ${data.type}`)
    }
  }

  const { channel } = useChannel(onMessage)
  useCheckOnArrival(channel, reload, mayBeOld)
}
