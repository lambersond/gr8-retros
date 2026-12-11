'use client'

import { Hourglass } from 'lucide-react'
import { useVotingRoster } from './use-voting-roster'
import { Avatar } from '@/components/avatar'
import { Popover } from '@/components/common'
import { VotingState } from '@/enums'
import { useAuth } from '@/hooks/use-auth'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'
import {
  isSessionLead,
  useBoardControlsState,
} from '@/providers/retro-board/controls'

// "Waiting on N": shown only to whoever leads the session while a vote is
// open, so they can see who hasn't cast yet without asking the room. Nobody
// else sees it, so no one is singled out in front of the group.
export function WaitingOnVoters() {
  const {
    user: { id: userId },
  } = useAuth()
  const { user } = useBoardPermissions()
  const { isVotingOpen, chosenFacilitatorId } = useBoardControlsState(s => ({
    isVotingOpen: s.boardControls.voting.state === VotingState.OPEN,
    chosenFacilitatorId: s.boardControls.chosenFacilitatorId,
  }))
  const { pending, departed } = useVotingRoster()

  const leadsSession = isSessionLead({
    chosenFacilitatorId,
    userId,
    hasFacilitator: user.hasFacilitator,
  })
  if (!leadsSession || !isVotingOpen || pending.length === 0) return

  return (
    <Popover
      asChild
      placement='bottom'
      content={
        <div className='mt-2 w-56 bg-paper rounded-xl border border-tertiary shadow p-3 flex flex-col gap-2 text-sm'>
          <p className='font-bold tracking-tight text-text-primary'>
            Not voted yet
          </p>
          <ul className='flex flex-col gap-1.5 max-h-60 overflow-y-auto'>
            {pending.map(person => (
              <li key={person.id} className='flex items-center gap-2'>
                <Avatar alt='' src={person.image} />
                <span className='truncate text-text-primary'>
                  {person.name}
                </span>
              </li>
            ))}
          </ul>
          {departed.length > 0 && (
            <p className='text-xs italic text-text-secondary'>
              {departed.length} left after voting
            </p>
          )}
        </div>
      }
    >
      <button
        type='button'
        className='flex items-center gap-1 px-2 py-0.5 text-xs font-medium whitespace-nowrap rounded-full border bg-warning/10 text-warning border-warning/30 hover:bg-warning/20 cursor-pointer'
      >
        <Hourglass size={12} aria-hidden />
        Waiting on <span className='tabular-nums'>{pending.length}</span>
        <span className='sr-only'> to vote</span>
      </button>
    </Popover>
  )
}
