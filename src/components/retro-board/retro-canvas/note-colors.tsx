import clsx from 'clsx'
import { Check, RotateCcw } from 'lucide-react'
import { IconButton } from '@/components/common'
import { NOTE_COLORS } from '@/constants'
import { AUTO_COLOR } from '@/utils/canvas/constants'
import type { NoteColorsProps } from './types'

/** The colors a note can have, and the way back to the one it came with. */
export function NoteColors({
  paper,
  isPicked,
  className,
  onPick,
}: Readonly<NoteColorsProps>) {
  return (
    <div
      role='group'
      aria-label='Color'
      className={clsx('flex items-center gap-1.5', className)}
    >
      {NOTE_COLORS.map(color => (
        <button
          key={color.name}
          type='button'
          title={color.name}
          aria-label={color.name}
          aria-pressed={color.paper === paper}
          onClick={() => onPick(color.name)}
          className='grid size-7 cursor-pointer place-items-center rounded-full border border-black/25 text-black forced-color-adjust-none pointer-coarse:size-9'
          style={{ backgroundColor: color.paper }}
        >
          {color.paper === paper && <Check aria-hidden className='size-4' />}
        </button>
      ))}
      {isPicked && (
        <IconButton
          icon={RotateCcw}
          tooltip='Back to its own color'
          intent='text-secondary'
          onClick={() => onPick(AUTO_COLOR)}
        />
      )}
    </div>
  )
}
