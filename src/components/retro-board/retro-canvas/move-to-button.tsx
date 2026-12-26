import { ChevronUp } from 'lucide-react'
import { MoveToMenu } from './move-to-menu'
import { Popover } from '@/components/common'
import type { MoveToButtonProps } from './types'

/** Puts the picked notes in a quadrant, for those who don't drag them there. */
export function MoveToButton({ names, onMove }: Readonly<MoveToButtonProps>) {
  return (
    <Popover
      asChild
      placement='top'
      content={<MoveToMenu names={names} onMove={onMove} />}
    >
      <button
        type='button'
        className='flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-md px-3 text-sm font-semibold hover:bg-text-primary/10'
      >
        Move to
        <ChevronUp aria-hidden className='size-4' />
      </button>
    </Popover>
  )
}
