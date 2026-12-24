import { useChannel } from 'ably/react'
import { useBoardReload } from './use-board-reload'
import { useBoardAccessRequestsMessageHandlers } from '@/providers/retro-board/board-access-requests'
import { useBoardSettingsMessageHandlers } from '@/providers/retro-board/board-settings'
import { useBoardCardsMessageHandlers } from '@/providers/retro-board/cards'
import { useBoardColumnsMessageHandlers } from '@/providers/retro-board/columns'
import type { WSMessage } from '@/types'

export function useMessageOrchestrator(channelId: string) {
  const settingsMessageHandlers = useBoardSettingsMessageHandlers()
  const cardsMessageHandlers = useBoardCardsMessageHandlers()
  const columnsMessageHandlers = useBoardColumnsMessageHandlers()
  const accessRequestsMessageHandlers = useBoardAccessRequestsMessageHandlers()

  const noteMessage = useBoardReload(channelId)

  const handlers = {
    ...settingsMessageHandlers,
    ...cardsMessageHandlers,
    ...columnsMessageHandlers,
    ...accessRequestsMessageHandlers,
  }

  const onMessage = (msg: unknown) => {
    noteMessage()
    const { data } = msg as WSMessage<string, { type: string }>
    const handler = handlers[data.type as keyof typeof handlers]
    if (handler) {
      handler(data)
    } else {
      console.warn(`No handler found for message type: ${data.type}`)
    }
  }

  useChannel({ channelName: channelId }, onMessage)
}
