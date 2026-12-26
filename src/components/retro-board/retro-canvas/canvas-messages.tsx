import { GroupingProblemMessage } from '../grouping-problem-message'
import { UnsavedNotesMessage } from '../unsaved-notes-message'
import type { GroupingProblem } from '@/providers/retro-board/cards'

/** What went wrong, if anything did. */
export function CanvasMessages({
  problem,
  hasFailedNotes,
  onRetryNotes,
}: Readonly<{
  problem?: GroupingProblem
  hasFailedNotes: boolean
  onRetryNotes: () => void
}>) {
  if (!problem && !hasFailedNotes) return

  return (
    <div
      // Or typing would end, and the button move away before the click.
      onMouseDown={event => event.preventDefault()}
      className='flex max-w-[92cqw] flex-col gap-1 rounded-lg border border-danger bg-paper px-3 py-2 shadow-card-hover'
    >
      {hasFailedNotes && <UnsavedNotesMessage onRetry={onRetryNotes} />}
      {problem && <GroupingProblemMessage problem={problem} />}
    </div>
  )
}
