import type { CountPillProps } from './types'

// A number in a small pill beside a label (e.g. a phase's votes per person).
// Screen readers get the phrase instead of the bare number.
export function CountPill({ value, phrase }: Readonly<CountPillProps>) {
  return (
    <>
      <span
        aria-hidden
        className='min-w-4 px-1 rounded-full bg-current/15 text-center tabular-nums'
      >
        {value}
      </span>
      <span className='sr-only'> ({phrase})</span>
    </>
  )
}
