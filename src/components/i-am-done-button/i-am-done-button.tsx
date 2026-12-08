'use client'

import clsx from 'clsx'
import { Check, LoaderCircle, RotateCcw } from 'lucide-react'
import {
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'
import type { IAmDoneButtonProps } from './types'

function getContent(isSubmitting: boolean, submitFailed: boolean) {
  if (isSubmitting) return { Icon: LoaderCircle, label: 'Casting…' }
  if (submitFailed)
    return { Icon: RotateCcw, label: 'Not recorded — cast again' }
  return { Icon: Check, label: 'Cast My Votes' }
}

export function IAmDoneButton({
  showBounceAnimation = false,
}: Readonly<IAmDoneButtonProps>) {
  const submitVotes = useBoardControlsActions(a => a.submitVotes)

  const { hasVoted, isSubmitting, submitFailed } = useBoardControlsState(s => ({
    hasVoted: s.hasVoted,
    isSubmitting: s.isSubmittingVotes,
    submitFailed: s.voteSubmitFailed,
  }))

  // Hidden once the shared state has the votes, wherever they were cast from.
  if (hasVoted) {
    return
  }

  const { Icon, label } = getContent(isSubmitting, submitFailed)

  return (
    <>
      <button
        type='button'
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className={clsx(
          'flex gap-2 items-center px-4 py-2 text-sm font-bold text-white rounded-md tracking-tight fixed left-1/2 -translate-x-1/2 z-50 cursor-pointer origin-center duration-500 ease-out disabled:cursor-wait disabled:opacity-80',
          submitFailed
            ? 'bg-danger hover:bg-danger/90 active:bg-danger/80'
            : 'bg-success hover:bg-success/90 active:bg-success/80',
          showBounceAnimation && !isSubmitting
            ? 'top-5 scale-125 animate-bounce fade-in shadow-lg shadow-success/30 ring-2 ring-success/50 ring-offset-2 ring-offset-transparent'
            : 'top-3.5 scale-75',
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
