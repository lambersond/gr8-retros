'use client'

import clsx from 'clsx'
import { Settings } from 'lucide-react'
import {
  GuidedControls,
  GuidedResetVotesButton,
  PhaseTimeline,
} from '../guided-mode'
import { getVotesPerPerson } from '../utils'
import { PhaseIndicators } from './phase-indicators'
import { FacilitatorActions, RetroActions } from './retro-actions'
import { UncountedVotesNotice } from './uncounted-votes-notice'
import { ViewingMembers } from './viewing-members'
import { BoardControls } from '@/components/board-controls'
import { GuidedPhase } from '@/enums'
import { useAuth } from '@/hooks/use-auth'
import { useBoardAccessRequests } from '@/providers/retro-board/board-access-requests'
import {
  useBoardPermissions,
  useBoardSettings,
  useBoardSettingsActions,
} from '@/providers/retro-board/board-settings'
import { useBoardControlsState } from '@/providers/retro-board/controls'

export function RetroBoardHeader({
  id,
  canvasActionsRef,
}: Readonly<{
  id: string
  /** Where the canvas puts its own buttons. */
  canvasActionsRef: React.Ref<HTMLDivElement>
}>) {
  const { boardName, isCanvas } = useBoardSettings()
  // During a guided session the second row's center becomes the phase flow and
  // its right becomes the guided controls, with Facilitator Actions kept to
  // their left. Sorts/Filters drop out: sorting re-sorts everyone's board and
  // the guided phases own the flow. The top row (name / controls / settings)
  // is unchanged. A canvas has no phases, and nothing to sort.
  const isGuided = useBoardControlsState(
    s => !!s.boardControls.guided?.isActive,
  )
  const guidedPhase = useBoardControlsState(
    s => s.boardControls.guided?.phase ?? GuidedPhase.REFLECT,
  )
  const votesPerPerson = useBoardControlsState(s =>
    getVotesPerPerson(s.boardControls.voting.limit),
  )

  return (
    <div className='bg-paper/50 px-3 py-2 flex flex-col gap-2'>
      <div className='flex items-center gap-3'>
        <div className='flex-1 min-w-0'>
          <h1 className='truncate font-semibold text-text-primary'>
            {/* Phones have no room for the label and the name. */}
            <span className='text-text-secondary mr-1 hidden md:inline'>
              Retro Session:
            </span>
            {boardName}
          </h1>
        </div>
        <BoardControls />
        {/* Only as wide as its icon on phones, which leaves the name the rest
            of the row; from md up it balances the name to center the pill. */}
        <div className='md:flex-1 flex justify-end'>
          <BoardSettingsButton />
        </div>
      </div>
      {/* In guided mode the phase timeline and the lead's controls don't fit
          side by side below lg, so the timeline wraps onto its own line under
          the members and controls there instead of running into them. */}
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2 min-h-9'>
        <div className='flex-1 min-w-0'>
          <ViewingMembers />
        </div>
        <div
          className={clsx(
            'flex-1 flex justify-center min-w-0',
            isGuided && 'max-lg:order-last max-lg:basis-full',
          )}
        >
          {isGuided && (
            <PhaseTimeline
              current={guidedPhase}
              votesPerPerson={votesPerPerson}
            />
          )}
          {!isGuided && !isCanvas && <PhaseIndicators />}
          {isCanvas && <div ref={canvasActionsRef} className='contents' />}
        </div>
        <div className='flex-1 flex justify-end items-center gap-2'>
          {isGuided || isCanvas ? (
            <FacilitatorActions id={id} />
          ) : (
            <RetroActions id={id} />
          )}
          {isGuided && <GuidedControls />}
        </div>
      </div>
      <UncountedVotesNotice />
      {isGuided && <GuidedResetVotesButton />}
    </div>
  )
}

function BoardSettingsButton() {
  const { openSidebar } = useBoardSettingsActions()
  const { isClaimed } = useBoardSettings()
  const { isAuthenticated } = useAuth()
  const { user } = useBoardPermissions()
  const { pending } = useBoardAccessRequests()

  const showSettingsButton = (isAuthenticated && !isClaimed) || user.hasMember
  if (!showSettingsButton) return

  const pendingCount = user.hasFacilitator ? pending.length : 0

  return (
    <button
      type='button'
      onClick={openSidebar}
      className='relative flex items-center gap-1.5 px-2 py-1 rounded cursor-pointer text-text-primary hover:bg-text-primary/10'
    >
      <span className='hidden md:inline text-sm font-medium'>
        Board Settings
      </span>
      <Settings className='size-5' />
      {pendingCount > 0 && (
        <span className='absolute -top-1 -right-1 min-w-4 h-4 px-1 flex items-center justify-center rounded-full bg-warning text-white text-[10px] font-semibold'>
          {pendingCount}
        </span>
      )}
    </button>
  )
}
