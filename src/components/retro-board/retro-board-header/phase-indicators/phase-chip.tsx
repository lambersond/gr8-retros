import { Tooltip } from '@/components/common'
import type { PhaseChipProps } from './types'

export function PhaseChip({
  label,
  tooltip,
  className,
  count,
}: Readonly<PhaseChipProps>) {
  return (
    <Tooltip title={tooltip} placement='bottom' asChild>
      <button
        type='button'
        className={`flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full border cursor-default ${className}`}
      >
        {label}
        {count && (
          <>
            <span
              aria-hidden
              className='min-w-4 px-1 rounded-full bg-current/15 text-center tabular-nums'
            >
              {count.value}
            </span>
            <span className='sr-only'> ({count.phrase})</span>
          </>
        )}
      </button>
    </Tooltip>
  )
}
