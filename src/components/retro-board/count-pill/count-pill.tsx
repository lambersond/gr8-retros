import clsx from 'clsx'
import type { CountPillProps } from './types'

// A number in a small pill beside a label (e.g. a phase's votes per person).
// Screen readers get the phrase instead of the bare number.
export function CountPill({
  value,
  phrase,
  className = 'bg-current/15',
}: Readonly<CountPillProps>) {
  return (
    <>
      <span
        aria-hidden
        className={clsx(
          'min-w-4 px-1 rounded-full text-center tabular-nums',
          className,
        )}
      >
        {value}
      </span>
      <span className='sr-only'> ({phrase})</span>
    </>
  )
}
