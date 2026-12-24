import clsx from 'clsx'
import { CircleAlert, X } from 'lucide-react'
import {
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'

// Also shown to someone who did cast, just too late, so it doesn't say that
// they hadn't.
function getMessage(count: number) {
  if (count === 0) return
  return count === 1
    ? "Voting closed before your pick was recorded, so it wasn't counted."
    : `Voting closed before your ${count} picks were recorded, so they weren't counted.`
}

export function UncountedVotesNotice() {
  const uncountedPicks = useBoardControlsState(s => s.uncountedPicks)
  const clearMyVotes = useBoardControlsActions(a => a.clearMyVotes)
  const message = getMessage(uncountedPicks)

  return (
    <div
      className={clsx(
        message
          ? 'flex items-center gap-2 mx-auto max-w-full rounded-md border border-warning/30 bg-warning/10 pl-3 pr-1 py-1 text-sm text-text-primary'
          : // Always there, so that screen readers announce the message.
            'sr-only',
      )}
    >
      {message && <CircleAlert aria-hidden className='size-4 shrink-0' />}
      <p role='status'>{message}</p>
      {message && (
        <button
          type='button'
          onClick={clearMyVotes}
          title='Dismiss'
          aria-label='Dismiss'
          className='p-1 rounded cursor-pointer hover:bg-text-primary/10'
        >
          <X className='size-4' />
        </button>
      )}
    </div>
  )
}
