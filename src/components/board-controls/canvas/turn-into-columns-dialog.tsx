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
import { planColumns, planQuadrants } from '@/utils/canvas/plan-columns'
import { toCanvasBoard } from '@/utils/canvas/to-canvas-board'
import { saveJson } from '@/utils/save-json'
import type { ColumnSource } from './types'
import type { CanvasCard } from '@/utils/canvas/types'

const BUTTON =
  'rounded-lg px-4 py-2 text-sm font-medium cursor-pointer aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

const TEXT = {
  groups: {
    url: 'columns',
    title: 'Turn groups into columns',
    intro:
      'Each group becomes a column, and everyone switches to the columns. The ones you have now stay if they still have notes that aren’t in a group.',
    wayBack:
      'You can go back to the canvas later, but the groups are columns from then on.',
  },
  quadrants: {
    url: 'quad-chart/columns',
    title: 'Turn quadrants into columns',
    intro:
      'Each quadrant becomes a column with its notes and groups, and everyone switches to the columns. The ones you have now stay if they still have notes that aren’t in a quadrant.',
    wayBack:
      'You can go back to the canvas later. Everything is where it was, in the colors of the new columns.',
  },
} as const

const count = (amount: number, one: string) =>
  amount === 1 ? `1 ${one}` : `${amount} ${one}s`

/** Shows the columns there would be, with the canvas as it is right now. */
export function TurnIntoColumnsDialog({
  source,
  onClose,
}: Readonly<{ source: ColumnSource; onClose: () => void }>) {
  const { url, title, intro, wayBack } = TEXT[source]
  const boardId = useBoardId()
  const { resolvedTheme } = useTheme()
  const { status, save } = useSave('TurnIntoColumns')
  // From then on it stays busy until the columns take the canvas's place, this
  // dialog included.
  const [isDone, setIsDone] = useState(false)
  const isBusy = status === 'saving' || isDone
  const { isCanvasLocked, quadChart: chart } = useBoardSettings()
  const { columns } = useBoardColumns()
  const board = toCanvasBoard(useBoardCards())
  const { made, kept } =
    chart && source === 'quadrants'
      ? planQuadrants({ ...board, chart }, columns)
      : planColumns(board, columns)
  const inMade = new Set(made.flatMap(column => column.cardIds))
  const groupColumns = new Map(
    board.groups.map(group => [group.id, group.column]),
  )
  const columnOf = ({ column, cardGroupId = '' }: CanvasCard) =>
    groupColumns.get(cardGroupId) ?? column
  const preview = [
    ...made.map(column => ({ column, notes: column.cardIds.length })),
    ...kept.map(column => ({
      column,
      notes: board.cards.filter(
        card => !inMade.has(card.id) && columnOf(card) === column.columnType,
      ).length,
    })),
  ]

  const turnIntoColumns = () =>
    save(
      () => saveJson(canvasUrl(boardId, url), 'POST', {}),
      () => setIsDone(true),
    )

  return (
    <Modal
      isOpen
      title={title}
      subtitle={status === 'failed' && <SaveFailedMessage />}
      onClose={onClose}
    >
      <p className='text-sm text-text-primary'>
        {intro}{' '}
        {isCanvasLocked
          ? 'You can only go back to the canvas once the owner has a plan again.'
          : wayBack}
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
          onClick={isBusy ? undefined : onClose}
          aria-disabled={isBusy}
          className={`${BUTTON} text-text-primary hover:not-aria-disabled:bg-text-primary/10`}
        >
          Cancel
        </button>
        <button
          type='button'
          onClick={isBusy ? undefined : turnIntoColumns}
          // Disabled, it would lose the focus, and Escape with it if this fails.
          aria-disabled={isBusy}
          className={`${BUTTON} bg-primary/85 text-text-primary hover:not-aria-disabled:bg-primary`}
        >
          {isBusy ? 'Making columns…' : `Make ${count(made.length, 'column')}`}
        </button>
      </div>
    </Modal>
  )
}
