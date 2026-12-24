'use client'

import { ArrowRight, LogOut } from 'lucide-react'
import { GUIDED_PHASE_LABELS } from './constants'
import { useGuidedAllVotesInPrompt } from './use-guided-all-votes-in-prompt'
import { useGuidedPhaseTransition } from './use-guided-phase-transition'
import { WaitingOnVoters } from '@/components/board-controls/voting'
import { useVotingProgress } from '@/components/board-controls/voting/use-voting-progress'
import { GUIDED_PHASE_ORDER, GuidedPhase } from '@/enums'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'
import {
  type GuidedVotingConfig,
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'

// Next is how the group moves on, so it is the filled primary action and keeps
// its "Next" label at every width; from xl up it also names the phase it moves
// to. End collapses to its icon below lg (keeping an accessible name and
// tooltip), and Next stays compact there, so the header's second row still
// fits the phase flow beside Facilitator Actions and these on narrower screens.
// White text in dark mode keeps the label above 4.5:1 on the primary fill.
const NEXT_BUTTON =
  'flex items-center gap-1.5 rounded-lg px-2.5 lg:px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap text-text-primary bg-primary/85 hover:bg-primary dark:text-white dark:hover:bg-primary/90 shadow-sm transition-colors cursor-pointer'

const DANGER_BUTTON =
  'flex items-center gap-1.5 rounded-lg px-2 lg:px-3 py-1.5 text-sm font-medium text-danger border border-danger/40 hover:bg-danger/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'

// The session lead's phase controls, rendered in the header's second row to the
// right of Facilitator Actions. Everyone else sees nothing from it; their board
// advances when the lead moves the group forward.
export function GuidedControls() {
  const { user } = useBoardPermissions()
  const {
    user: { id: userId },
  } = useAuth()
  const { phase, chosenFacilitatorId, votingLimit, votingMode } =
    useBoardControlsState(s => ({
      phase: s.boardControls.guided?.phase ?? GuidedPhase.REFLECT,
      chosenFacilitatorId: s.boardControls.chosenFacilitatorId,
      votingLimit: s.boardControls.voting.limit,
      votingMode: s.boardControls.voting.mode,
    }))
  const endRetro = useBoardControlsActions(a => a.endRetro)
  const transition = useGuidedPhaseTransition()
  const { voted, votingMembers } = useVotingProgress()
  const { openModal } = useModals()
  useGuidedAllVotesInPrompt()

  const index = GUIDED_PHASE_ORDER.indexOf(phase)
  const isLast = index >= GUIDED_PHASE_ORDER.length - 1
  const nextPhase = GUIDED_PHASE_ORDER[index + 1]
  const nextLabel = GUIDED_PHASE_LABELS[nextPhase]
  // A chosen facilitator can advance the phases alongside Facilitator-role
  // users (additive, so the session can't stall if that person drops off).
  // This End stays with the Facilitator role; anyone can end the retro from the
  // last screen of Discuss.
  const isChosenFacilitator =
    !!chosenFacilitatorId && chosenFacilitatorId === userId
  const showNext = !isLast && (user.hasFacilitator || isChosenFacilitator)
  const showEnd = user.hasFacilitator

  if (!showNext && !showEnd) return

  // Via transition so the "Not everyone has voted" confirm below tallies the
  // votes in when it's clicked, not when it opened, and does nothing if the
  // session has already moved on by then.
  const advance = () => transition(phase, nextPhase)

  // Whoever moves the group into Vote picks the votes per person and mode on
  // the way in; the session only moves, with them, once the vote is started.
  const promptVoteSetup = () => {
    openModal('StartGuidedVoteModal', {
      limit: votingLimit,
      mode: votingMode,
      onConfirm: (votingConfig: GuidedVotingConfig) =>
        transition(phase, GuidedPhase.VOTE, votingConfig),
    })
  }

  const handleNext = () => {
    // Warn before leaving the Vote phase while submissions are still missing.
    if (phase === GuidedPhase.VOTE && voted < votingMembers) {
      openModal('ConfirmModal', {
        title: 'Not everyone has voted',
        message: `Only ${voted} of ${votingMembers} have submitted their votes. Picks that haven't been cast won't count. Move on to Discuss anyway?`,
        confirmButtonText: 'Yes, continue',
        cancelButtonText: 'Keep voting',
        color: 'danger',
        onConfirm: advance,
      })
      return
    }
    if (nextPhase === GuidedPhase.VOTE) {
      promptVoteSetup()
      return
    }
    advance()
  }

  const handleEnd = () => {
    openModal('ConfirmModal', {
      title: 'End guided session?',
      message:
        'This ends the guided session and returns everyone to the standard board layout.',
      confirmButtonText: 'End session',
      cancelButtonText: 'Stay in guided mode',
      color: 'danger',
      onConfirm: endRetro,
    })
  }

  return (
    <div className='flex items-center gap-2'>
      <WaitingOnVoters />
      {showNext && (
        <button
          type='button'
          onClick={handleNext}
          title={`Next phase: ${nextLabel}`}
          aria-label={`Next: ${nextLabel}`}
          className={NEXT_BUTTON}
        >
          <span>
            Next
            <span className='hidden xl:inline'>: {nextLabel}</span>
          </span>
          <ArrowRight className='size-4' />
        </button>
      )}
      {showEnd && (
        <button
          type='button'
          onClick={handleEnd}
          title='End guided session'
          aria-label='End guided session'
          className={DANGER_BUTTON}
        >
          <span className='hidden lg:inline'>End</span>
          <LogOut className='size-4' />
        </button>
      )}
    </div>
  )
}
