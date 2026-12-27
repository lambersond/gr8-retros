import { useMessageOrchestrator } from './use-message-orchestrator'
import type { MessageOrchestratorProps } from './types'

export function MessageOrchestrator({
  children,
  boardId,
  mayBeOld,
}: Readonly<MessageOrchestratorProps>) {
  useMessageOrchestrator(boardId, mayBeOld)
  return children
}
