'use client'

import clsx from 'clsx'
import { Check, LoaderCircle, RotateCcw } from 'lucide-react'
import {
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'
import { formatVoteCount } from '@/utils/format-vote-count'

function getContent(
  isSubmitting: boolean,
  submitFailed: boolean,
  castLabel: string,
) {
  if (isSubmitting) return { Icon: LoaderCircle, label: 'Casting…' }
  if (submitFailed) return { Icon: RotateCcw, label: 'Not cast — retry' }
  return { Icon: Check, label: castLabel }
}

// Casting none is a way to finish too, so there is a label for it. The limit
// can be lowered below what was already picked.
function getCastLabel(pickCount: number, limit: number) {
  if (pickCount === 0) return 'Cast My Votes'
  if (pickCount >= limit) return `Cast ${formatVoteCount(pickCount)}`
  return `Cast ${pickCount} of ${formatVoteCount(limit)}`
}

// Full size from the first pick, so it isn't missed with votes still left. On
// phones it doesn't grow past what fits beside the share button in the app bar,
// which on the smallest ones is the small size.
function getSizeClasses(pickCount: number, isReadyToCast: boolean) {
  if (isReadyToCast)
    return 'top-5 sm:scale-125 animate-bounce fade-in shadow-lg shadow-success/30 ring-2 ring-success/50 ring-offset-2 ring-offset-transparent'
  return pickCount > 0 ? 'top-3.5' : 'top-3.5 scale-75'
}

export function IAmDoneButton() {
  const submitVotes = useBoardControlsActions(a => a.submitVotes)

  const { pickCount, limit, hasVoted, isSubmitting, submitFailed } =
    useBoardControlsState(s => ({
      pickCount: s.votes.length,
      limit: s.boardControls.voting.limit,
      hasVoted: s.hasVoted,
      isSubmitting: s.isSubmittingVotes,
      submitFailed: s.voteSubmitFailed,
    }))

  // Hidden once the shared state has the votes, wherever they were cast from.
  if (hasVoted) {
    return
  }

  const { Icon, label } = getContent(
    isSubmitting,
    submitFailed,
    getCastLabel(pickCount, limit),
  )
  const isReadyToCast = pickCount > 0 && pickCount >= limit && !isSubmitting

  return (
    <>
      <button
        type='button'
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className={clsx(
          'flex gap-1.5 sm:gap-2 items-center px-2.5 sm:px-4 py-2 text-sm font-bold whitespace-nowrap text-white rounded-md tracking-tight fixed max-[350px]:scale-75 left-1/2 -translate-x-1/2 z-50 cursor-pointer origin-center duration-500 ease-out disabled:cursor-wait disabled:opacity-80',
          submitFailed
            ? 'bg-danger hover:bg-danger/90 active:bg-danger/80'
            : 'bg-success hover:bg-success/90 active:bg-success/80',
          getSizeClasses(pickCount, isReadyToCast),
        )}
        onClick={e => {
          e.stopPropagation()
          e.preventDefault()
          submitVotes()
        }}
      >
        <Icon className={clsx('size-5', { 'animate-spin': isSubmitting })} />
        {label}
      </button>
      <span role='alert' className='sr-only'>
        {submitFailed && 'Your votes were not recorded. Cast them again.'}
      </span>
    </>
  )
}
