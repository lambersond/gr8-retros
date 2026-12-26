'use client'

import clsx from 'clsx'
import { useLinkStatus } from 'next/link'

/**
 * Inside a Link: shows that the page it leads to is on its way, for pages
 * without a loading state. Takes up its space all the time, so nothing moves.
 */
export function LinkSpinner({ className }: Readonly<{ className?: string }>) {
  const { pending } = useLinkStatus()

  return (
    <span
      aria-hidden
      className={clsx(
        'inline-block size-4 shrink-0 rounded-full border-2 border-current border-r-transparent',
        // Not for a page that is there almost at once.
        pending
          ? 'animate-spin opacity-100 transition-opacity delay-100'
          : 'opacity-0',
        className,
      )}
    />
  )
}
