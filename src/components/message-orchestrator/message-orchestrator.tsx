import { useMessageOrchestrator } from './use-message-orchestrator'
import type { MessageOrchestratorProps } from './types'

export function MessageOrchestrator({
  children,
  boardId,
  hasWaited,
}: Readonly<MessageOrchestratorProps>) {
  useMessageOrchestrator(boardId, hasWaited)
  return children
}
