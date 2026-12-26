import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { Check, TriangleAlert } from 'lucide-react'
import type { CopyButtonProps } from './types'

const SHOWN_MS = 2000

const OUTCOMES = {
  copied: { icon: Check, text: 'Copied' },
  failed: { icon: TriangleAlert, text: 'Your browser didn’t allow that' },
}

/** Copies something, and says whether that worked. */
export function CopyButton({
  icon,
  children,
  isPrimary,
  autoFocus,
  onCopy,
}: Readonly<CopyButtonProps>) {
  const [outcome, setOutcome] = useState<keyof typeof OUTCOMES>()
  const { icon: Icon, text } = outcome
    ? OUTCOMES[outcome]
    : { icon, text: children }

  useEffect(() => {
    if (!outcome) return
    const timer = setTimeout(() => setOutcome(undefined), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [outcome])

  return (
    <button
      type='button'
      autoFocus={autoFocus}
      onClick={async () => setOutcome((await onCopy()) ? 'copied' : 'failed')}
      className={clsx(
        'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap text-text-primary cursor-pointer',
        isPrimary
          ? 'bg-primary/85 hover:bg-primary'
          : 'border border-border-dark hover:bg-text-primary/10',
      )}
    >
      <Icon aria-hidden className='size-4 shrink-0' />
      <span aria-live='polite'>{text}</span>
    </button>
  )
}
