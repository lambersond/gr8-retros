export type MessageOrchestratorProps = {
  children: React.ReactNode
  boardId: string
  /** Others may have gone on since it was loaded. */
  mayBeOld: boolean
}
