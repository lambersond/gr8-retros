import type { ModalProps } from '../types'
import type { GuidedVotingConfig } from '@/providers/retro-board/controls/types'

/** `limit` and `mode` are the board's current ones, to start from. */
export interface StartGuidedVoteModalProps
  extends ModalProps, GuidedVotingConfig {
  /** Gets the votes per person (within the supported range) and mode picked. */
  onConfirm: (votingConfig: GuidedVotingConfig) => void
}

export type StartGuidedVoteFormProps = GuidedVotingConfig & {
  onConfirm: (votingConfig: GuidedVotingConfig) => void
  onCancel: VoidFunction
}
