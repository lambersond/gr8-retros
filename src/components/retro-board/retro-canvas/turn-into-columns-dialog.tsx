import { useState } from 'react'
import { useTheme } from 'next-themes'
import { Modal } from '@/components/common'
import { SaveFailedMessage } from '@/components/save-failed-message'
import { useBoardId } from '@/hooks/use-board-id'
import { useSave } from '@/hooks/use-save'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { planColumns } from '@/utils/canvas/plan-columns'
import { saveJson } from '@/utils/save-json'
import type { CanvasBoard } from '@/utils/canvas/types'

const BUTTON =
  'rounded-lg px-4 py-2 text-sm font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-50'

const count = (amount: number, one: string) =>
  amount === 1 ? `1 ${one}` : `${amount} ${one}s`

/** Shows the columns a canvas would become, as it is right now. */
export function TurnIntoColumnsDialog({
  board,
  onClose,
}: Readonly<{ board: CanvasBoard; onClose: () => void }>) {
  const boardId = useBoardId()
  const { resolvedTheme } = useTheme()
  const { status, save } = useSave('TurnIntoColumns')
  // From then on it stays busy until the columns take the canvas's place, this
  // dialog included.
  const [isDone, setIsDone] = useState(false)
  const isBusy = status === 'saving' || isDone
  const columns = planColumns(board)

  const turnIntoColumns = () =>
    save(
      () => saveJson(canvasUrl(boardId, 'columns'), 'POST', {}),
      () => setIsDone(true),
    )

  return (
    <Modal
      isOpen
      title='Turn into columns'
      subtitle={status === 'failed' && <SaveFailedMessage />}
      onClose={onClose}
    >
      <p className='text-sm text-text-primary'>
        Everyone on the board switches to these columns, with their notes in
        them. After that you can vote, comment and discuss as on any other
        board. You can&apos;t go back to the canvas.
      </p>
      <ol className='my-3 flex max-h-80 flex-col gap-1.5 overflow-y-auto'>
        {columns.map(column => {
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
                {count(column.cardIds.length, 'note')}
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
          {isBusy
            ? 'Making columns…'
            : `Make ${count(columns.length, 'column')}`}
        </button>
      </div>
    </Modal>
  )
}
