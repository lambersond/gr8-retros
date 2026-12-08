import clsx from 'clsx'
import { usePopover } from '@/components/common'
import {
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'

const canReset = true

export function ClosedVote() {
  const popover = usePopover()
  const { resetVoting } = useBoardControlsActions(a => ({
    resetVoting: a.resetVoting,
  }))
  const voted = useBoardControlsState(
    s => Object.keys(s.voteSubmissions).length,
  )

  return (
    <div className='flex justify-between items-center'>
      <div
        className={clsx('flex flex-col items-center', {
          'mx-auto': !canReset,
        })}
      >
        <p className='text-3xl'>{voted}</p>
        <p className='text-sm italic text-text-secondary tracking-tight -mt-1'>
          Voted
        </p>
      </div>
      <div className='flex gap-2 justify-end'>
        {canReset && (
          <button
            onClick={() => {
              resetVoting()
              popover.setOpen(false)
            }}
            className='border border-border-light px-4 py-2 bg-tertiary/80 text-text-secondary rounded-md hover:bg-tertiary transition tracking-wide text-sm cursor-pointer'
          >
            Reset Votes
          </button>
        )}
      </div>
    </div>
  )
}
