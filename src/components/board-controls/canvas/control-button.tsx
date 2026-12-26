import type { LucideIcon } from 'lucide-react'

/** One of the things to do with the canvas, in the board controls. */
export function ControlButton({
  icon: Icon,
  label,
  isBusy = false,
  onClick,
}: Readonly<{
  icon: LucideIcon
  label: string
  isBusy?: boolean
  onClick: () => void
}>) {
  return (
    <button
      type='button'
      onClick={onClick}
      disabled={isBusy}
      className='flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold transition-colors hover:not-disabled:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50'
    >
      <Icon aria-hidden className='size-4' />
      {label}
    </button>
  )
}
