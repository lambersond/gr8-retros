'use client'

import { useMemo } from 'react'
import { Eraser, Play } from 'lucide-react'
import { PhaseChip } from './phase-chip'
import { useChosenFacilitatorPrompts } from './use-chosen-facilitator-prompts'
import { formatVoteCount, getVotesPerPerson } from './utils'
import { Tooltip } from '@/components/common'
import { VotingState } from '@/enums'
import { useAuth } from '@/hooks/use-auth'
import {
  isFacilitateSessionAvailable,
  useBoardPermissions,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import {
  getVoteSubmission,
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'

export function PhaseIndicators() {
  const { user } = useAuth()
  const {
    votingState,
    votesPerPerson,
    isFacilitatorMode,
    chosenFacilitatorId,
    mySubmission,
  } = useBoardControlsState(s => ({
    votingState: s.boardControls.voting.state,
    votesPerPerson: getVotesPerPerson(s.boardControls.voting.limit),
    isFacilitatorMode: s.boardControls.facilitatorMode.isActive,
    chosenFacilitatorId: s.boardControls.chosenFacilitatorId,
    // Shared state, so it shows once the votes are recorded, from any tab.
    mySubmission: getVoteSubmission(s.voteSubmissions, user.id),
  }))
  const { toggleFacilitatorMode, undoVoteSubmission } = useBoardControlsActions(
    a => ({
      toggleFacilitatorMode: a.toggleFacilitatorMode,
      undoVoteSubmission: a.undoVoteSubmission,
    }),
  )
  const { settings } = useBoardSettings()
  const { user: roleUser } = useBoardPermissions()
  // Rendered for everyone in a normal session, so it carries the chosen
  // facilitator's "All votes are in" / "Start Discussions" prompts.
  useChosenFacilitatorPrompts()

  const isVotingActive = votingState === VotingState.OPEN
  const isVotingClosed = votingState === VotingState.CLOSED
  const canDiscuss = isFacilitateSessionAvailable(settings)
  const isChosenFacilitator =
    !!chosenFacilitatorId && chosenFacilitatorId === user.id

  const canStartDiscussions = useMemo(() => {
    if (!isVotingClosed || !canDiscuss || isFacilitatorMode) {
      return false
    }
    if (chosenFacilitatorId) return isChosenFacilitator
    return roleUser.hasFacilitator
  }, [
    isVotingClosed,
    canDiscuss,
    isFacilitatorMode,
    chosenFacilitatorId,
    isChosenFacilitator,
    roleUser.hasFacilitator,
  ])

  if (!isVotingActive && !isVotingClosed && !isFacilitatorMode) return

  return (
    <div className='flex items-center gap-2'>
      {isVotingActive && (
        <PhaseChip
          label='Voting is Active'
          tooltip='Make sure to submit your vote when you are finished by pressing the Cast My Votes button'
          className='bg-primary/10 text-primary border-primary/30'
          count={{
            value: votesPerPerson,
            phrase: `${formatVoteCount(votesPerPerson)} per person`,
          }}
        />
      )}
      {isVotingActive && mySubmission && (
        <>
          <PhaseChip
            label='Votes Submitted'
            tooltip='Your votes have been submitted for this round.'
            className='bg-success/10 text-success border-success/30'
            count={{
              value: mySubmission.length,
              phrase: `${formatVoteCount(mySubmission.length)} cast`,
            }}
          />
          <Tooltip
            title='Undo your submission and edit your votes'
            placement='bottom'
            asChild
          >
            <button
              type='button'
              onClick={undoVoteSubmission}
              className='flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border bg-danger/10 text-danger border-danger/30 hover:bg-danger/20 cursor-pointer'
            >
              <Eraser size={12} />
              Reset My Votes
            </button>
          </Tooltip>
        </>
      )}
      {isVotingClosed && (
        <>
          <PhaseChip
            label='Voting is Closed'
            tooltip='Voting is now closed. Make sure to reset voting to add more cards.'
            className='bg-warning/10 text-warning border-warning/30'
          />
          {canStartDiscussions && (
            <Tooltip
              title='Begin reviewing cards in facilitation mode'
              placement='bottom'
              asChild
            >
              <button
                type='button'
                onClick={toggleFacilitatorMode}
                className='flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border bg-info/10 text-info border-info/30 hover:bg-info/20 cursor-pointer'
              >
                <Play size={12} className='fill-current' />
                Start Discussions
              </button>
            </Tooltip>
          )}
        </>
      )}
      {isFacilitatorMode && (
        <PhaseChip
          label='Facilitation Mode is Active'
          tooltip='Facilitation Session is now active, to return to Column Mode remember to end the Facilitation Session.'
          className='bg-info/10 text-info border-info/30'
        />
      )}
    </div>
  )
}
