import clsx from 'clsx'
import {
  Ban,
  CircleSlash,
  EyeOff,
  Hourglass,
  Loader,
  LogOut,
} from 'lucide-react'
import { formatElapsed } from './utils'
import type { DiceLogRowProps } from './types'

// Every status but 'rolled', which shows the result instead.
const STATUS_BADGES = {
  pending: { Icon: Hourglass, label: 'Not received yet' },
  prompted: { Icon: Loader, label: 'Choosing…' },
  dismissed: { Icon: EyeOff, label: 'Dismissed' },
  dnr: { Icon: Ban, label: 'DNR' },
  left: { Icon: LogOut, label: 'Left' },
  out: { Icon: CircleSlash, label: 'Out' },
}

export function DiceLogRow({
  row,
  showTimings,
  action,
}: Readonly<DiceLogRowProps>) {
  const isLagging = showTimings && row.isLagging
  const hasResult = row.result !== undefined && row.status !== 'dnr'
  const badge = row.status === 'rolled' ? undefined : STATUS_BADGES[row.status]
  const lagNote = isLagging ? 'lagging · ' : ''
  const timing =
    showTimings && row.elapsedMs !== undefined
      ? lagNote + formatElapsed(row.elapsedMs)
      : undefined

  return (
    <li
      className={clsx('flex flex-col gap-1 rounded-md px-1 py-0.5', {
        'bg-warning/15': isLagging,
        'opacity-60': row.status === 'out',
      })}
    >
      <div className='flex items-center justify-between gap-2'>
        <span className='truncate text-sm text-text-primary'>{row.name}</span>
        <span className='flex flex-shrink-0 items-center gap-1.5'>
          {row.history.length > 0 && (
            <span className='text-xs text-text-secondary'>
              {row.history.join(' → ')} →
            </span>
          )}
          {badge && (
            <span className='flex items-center gap-1 text-xs font-semibold text-text-secondary'>
              <badge.Icon
                aria-hidden
                size={14}
                className={clsx({ 'animate-spin': row.status === 'prompted' })}
              />
              {badge.label}
            </span>
          )}
          {hasResult && (
            <span
              className='text-lg font-bold tabular-nums'
              style={{ color: row.color ?? 'inherit' }}
            >
              {row.result}
            </span>
          )}
          {row.isLate && (
            <span className='rounded-full border border-border-light px-1.5 text-[10px] uppercase text-text-secondary'>
              late
            </span>
          )}
        </span>
      </div>
      {(timing || action) && (
        <div className='flex items-center justify-between gap-2 text-xs text-text-secondary'>
          {action ? (
            <button
              type='button'
              onClick={action.onClick}
              className='cursor-pointer font-semibold text-primary hover:underline'
            >
              {action.label}
            </button>
          ) : (
            <span />
          )}
          {timing && <span className='tabular-nums'>{timing}</span>}
        </div>
      )}
    </li>
  )
}
