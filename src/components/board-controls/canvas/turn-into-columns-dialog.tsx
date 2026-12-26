import { useState } from 'react'
import { useTheme } from 'next-themes'
import { Modal } from '@/components/common'
import { SaveFailedMessage } from '@/components/save-failed-message'
import { useBoardId } from '@/hooks/use-board-id'
import { useSave } from '@/hooks/use-save'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { useBoardCards } from '@/providers/retro-board/cards'
import { useBoardColumns } from '@/providers/retro-board/columns'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { planColumns } from '@/utils/canvas/plan-columns'
import { toCanvasBoard } from '@/utils/canvas/to-canvas-board'
import { saveJson } from '@/utils/save-json'

const BUTTON =
  'rounded-lg px-4 py-2 text-sm font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-50'

const count = (amount: number, one: string) =>
  amount === 1 ? `1 ${one}` : `${amount} ${one}s`

/** Shows the columns there would be, with the canvas as it is right now. */
export function TurnIntoColumnsDialog({
  onClose,
}: Readonly<{ onClose: () => void }>) {
  const boardId = useBoardId()
  const { resolvedTheme } = useTheme()
  const { status, save } = useSave('TurnIntoColumns')
  // From then on it stays busy until the columns take the canvas's place, this
  // dialog included.
  const [isDone, setIsDone] = useState(false)
  const isBusy = status === 'saving' || isDone
  const { isCanvasLocked } = useBoardSettings()
  const { columns } = useBoardColumns()
  const board = toCanvasBoard(useBoardCards())
  const { made, kept } = planColumns(board, columns)
  const preview = [
    ...made.map(column => ({ column, notes: column.cardIds.length })),
    ...kept.map(column => ({
      column,
      notes: board.cards.filter(
        card => !card.cardGroupId && card.column === column.columnType,
      ).length,
    })),
  ]

  const turnIntoColumns = () =>
    save(
      () => saveJson(canvasUrl(boardId, 'columns'), 'POST', {}),
      () => setIsDone(true),
    )

  return (
    <Modal
      isOpen
      title='Turn groups into columns'
      subtitle={status === 'failed' && <SaveFailedMessage />}
      onClose={onClose}
    >
      <p className='text-sm text-text-primary'>
        Each group becomes a column, and everyone switches to the columns. The
        ones you have now stay if they still have notes that aren&apos;t in a
        group.{' '}
        {isCanvasLocked
          ? 'You can only go back to the canvas once the owner has a plan again.'
          : 'You can go back to the canvas later, but the groups are columns from then on.'}
      </p>
      <ol className='my-3 flex max-h-80 flex-col gap-1.5 overflow-y-auto'>
        {preview.map(({ column, notes }) => {
          const isDark = resolvedTheme === 'dark'
          return (
            <li
              key={column.columnType}
              className='flex items-center justify-between gap-3 rounded-md px-3 py-1.5 text-sm font-semibold'
              style={{
                backgroundColor: isDark
                  ? column.darkTitleBg
                  : column.lightTitleBg,
                color: isDark ? column.darkTitleText : column.lightTitleText,
              }}
            >
              <span className='truncate'>
                {[column.emoji, column.label].filter(Boolean).join(' ')}
              </span>
              <span className='shrink-0 font-normal'>
                {count(notes, 'note')}
              </span>
            </li>
          )
        })}
      </ol>
      <div className='flex justify-end gap-2'>
        <button
          type='button'
          onClick={onClose}
          disabled={isBusy}
          className={`${BUTTON} text-text-primary hover:not-disabled:bg-text-primary/10`}
        >
          Cancel
        </button>
        <button
          type='button'
          onClick={turnIntoColumns}
          disabled={isBusy}
          className={`${BUTTON} bg-primary/85 text-text-primary hover:not-disabled:bg-primary`}
        >
          {isBusy ? 'Making columns…' : `Make ${count(made.length, 'column')}`}
        </button>
      </div>
    </Modal>
  )
}
