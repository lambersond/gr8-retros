import { Tooltip } from '@/components/common'
import { CountPill } from '@/components/retro-board/count-pill'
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
        {count && <CountPill value={count.value} phrase={count.phrase} />}
      </button>
    </Tooltip>
  )
}
