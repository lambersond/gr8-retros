import clsx from 'clsx'
import { Vote } from 'lucide-react'
import { VotingState } from '@/enums'
import { useBoardControlsState } from '@/providers/retro-board/controls'

export function VotesRemaining() {
  const votingState = useBoardControlsState(s => s.boardControls.voting.state)

  const isVotingIdle = votingState === VotingState.IDLE
  const isVotingOpen = votingState === VotingState.OPEN
  const isVotingClosed = votingState === VotingState.CLOSED

  return (
    <Vote
      className={clsx({
        'text-primary': isVotingOpen,
        'text-warning': isVotingClosed,
        'text-text-secondary': isVotingIdle,
      })}
    />
  )
}
