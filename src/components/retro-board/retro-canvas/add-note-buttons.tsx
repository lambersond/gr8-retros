import clsx from 'clsx'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useBoardId } from '@/hooks/use-board-id'
import { phoneNotesPath } from '@/utils/canvas/canvas-url'

const BUTTON =
  'flex items-center gap-1 rounded-md bg-primary/85 px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-text-primary hover:bg-primary'

/**
 * Phones get a page of their own to type on. `ref` is around both, of which only
 * one is on screen.
 */
export function AddNoteButtons({
  ref,
  onAddNote,
}: Readonly<{
  ref: React.Ref<HTMLDivElement>
  onAddNote: () => void
}>) {
  const boardId = useBoardId()

  return (
    <div ref={ref} className='contents'>
      <button
        type='button'
        onClick={onAddNote}
        className={clsx(BUTTON, 'cursor-pointer max-sm:hidden')}
      >
        <Plus aria-hidden className='size-4' />
        Add note
      </button>
      <Link
        href={phoneNotesPath(boardId)}
        className={clsx(BUTTON, 'sm:hidden')}
      >
        <Plus aria-hidden className='size-4' />
        Add notes
      </Link>
    </div>
  )
}
