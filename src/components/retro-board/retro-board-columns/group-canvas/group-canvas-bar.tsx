import { AddCardButton } from './add-card-button'
import { useColumnMap } from '@/components/column-badge'
import { useBoardColumns } from '@/providers/retro-board/columns'

/** The key to the card colours, which is also how to add a late card. */
export function GroupCanvasBar({
  hasGroups,
  isTouch,
}: Readonly<{ hasGroups: boolean; isTouch: boolean }>) {
  const { columns } = useBoardColumns()
  const columnMap = useColumnMap()

  return (
    <div className='flex flex-wrap items-center gap-2 px-3 py-2'>
      {columns.map(column => (
        <AddCardButton
          key={column.id}
          column={column}
          colors={columnMap[column.columnType]}
        />
      ))}
      {!hasGroups && (
        <p className='text-sm text-text-secondary'>
          {isTouch
            ? 'Tap a card, then drag it onto another to group them, or tap several cards.'
            : 'Drag a card onto another to group them, or click several cards.'}
        </p>
      )}
    </div>
  )
}
