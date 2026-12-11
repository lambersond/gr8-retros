'use client'

import { StartGuidedVoteForm } from './start-guided-vote-form'
import { Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { StartGuidedVoteModalProps } from './types'
import type { GuidedVotingConfig } from '@/providers/retro-board/controls/types'

// Asks the session lead for the votes per person and voting mode as a guided
// session moves into Vote. The modal manager renders it outside the board's
// providers, so it gets the board's current settings through props. Closing
// it any way other than Start voting leaves the session where it is.
export function StartGuidedVoteModal({
  open = true,
  limit,
  mode,
  onConfirm,
}: Readonly<StartGuidedVoteModalProps>) {
  const { closeModal } = useModals()

  const handleClose = () => {
    closeModal('StartGuidedVoteModal')
  }

  const handleConfirm = (votingConfig: GuidedVotingConfig) => {
    onConfirm(votingConfig)
    handleClose()
  }

  return (
    <Modal title='Start voting' isOpen={open} onClose={handleClose}>
      {/* Mounted afresh each time the modal opens, so the form starts from
          the board's settings as they are then. */}
      <StartGuidedVoteForm
        limit={limit}
        mode={mode}
        onConfirm={handleConfirm}
        onCancel={handleClose}
      />
    </Modal>
  )
}
