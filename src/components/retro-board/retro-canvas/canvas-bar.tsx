import clsx from 'clsx'
import { Plus, Smartphone } from 'lucide-react'
import Link from 'next/link'
import { GroupingProblemMessage } from '../grouping-problem-message'
import { UnsavedNotesMessage } from '../unsaved-notes-message'
import { TurnIntoColumnsButton } from './turn-into-columns-button'
import { useBoardId } from '@/hooks/use-board-id'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'
import { phoneNotesPath } from '@/utils/canvas/canvas-url'
import type { CanvasBarProps } from './types'
import type { CanvasBoard } from '@/utils/canvas/types'

const ADD_BUTTON =
  'flex items-center gap-1 rounded-md bg-primary/85 px-3 py-1.5 text-sm font-semibold text-text-primary hover:bg-primary'

function getHint({ cards, groups }: CanvasBoard, isTouch: boolean) {
  if (cards.length === 0) {
    return 'Type a note and press Enter, or paste a list to add a note for each line.'
  }
  if (cards.length === 1 || groups.length > 0) return
  return isTouch
    ? 'Tap a note, then drag it onto another to group them, or tap several notes.'
    : 'Drag a note onto another to group them, or click several notes.'
}

export function CanvasBar({
  board,
  isLocked,
  isTouch,
  problem,
  hasFailedNotes,
  addNoteRef,
  phonePanel,
  onAddNote,
  onRetryNotes,
}: Readonly<CanvasBarProps>) {
  const boardId = useBoardId()
  const { user } = useBoardPermissions()
  const hasProblem = hasFailedNotes || !!problem

  return (
    <div className='flex min-h-13 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2'>
      {!isLocked && (
        <>
          <button
            type='button'
            ref={addNoteRef}
            onClick={onAddNote}
            className={clsx(ADD_BUTTON, 'cursor-pointer max-sm:hidden')}
          >
            <Plus aria-hidden className='size-4' />
            Add note
          </button>
          <Link
            href={phoneNotesPath(boardId)}
            className={clsx(ADD_BUTTON, 'sm:hidden')}
          >
            <Plus aria-hidden className='size-4' />
            Add notes
          </Link>
          <button
            type='button'
            ref={phonePanel.buttonRef}
            aria-expanded={phonePanel.isOpen}
            aria-controls={phonePanel.id}
            onClick={phonePanel.toggle}
            className='flex items-center gap-1.5 rounded-md border border-border-dark px-3 py-1.5 text-sm font-semibold text-text-primary cursor-pointer hover:bg-text-primary/10 max-sm:hidden'
          >
            <Smartphone aria-hidden className='size-4' />
            Add from phone
          </button>
        </>
      )}
      <div className='text-sm text-text-secondary max-sm:order-last max-sm:basis-full max-sm:empty:hidden'>
        {hasFailedNotes && <UnsavedNotesMessage onRetry={onRetryNotes} />}
        {problem && <GroupingProblemMessage problem={problem} />}
        {!hasProblem && !isLocked && getHint(board, isTouch)}
      </div>
      {user.hasFacilitator && board.groups.length > 0 && (
        <div className='ml-auto'>
          <TurnIntoColumnsButton board={board} />
        </div>
      )}
    </div>
  )
}
