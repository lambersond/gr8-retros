import { Plus } from 'lucide-react'
import { useColumn } from '../../hooks/use-column'
import type { AddCardButtonProps } from './types'

// The canvas has no column headers, so this is both the way to add a late card
// and the key to the colours.
export function AddCardButton({
  column,
  colors,
}: Readonly<AddCardButtonProps>) {
  const { handleAddCard } = useColumn(
    column.columnType,
    column.tagline ?? 'Add Card Content',
    column.placeholder ?? 'Enter card content...',
  )

  return (
    <button
      type='button'
      onClick={handleAddCard}
      title='Add Card'
      aria-label={`Add a card to ${column.label}`}
      className='flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap cursor-pointer hover:brightness-95'
      style={{ backgroundColor: colors.titleBg, color: colors.titleText }}
    >
      {column.emoji && <span aria-hidden>{column.emoji}</span>}
      {column.label}
      <Plus aria-hidden className='size-4' />
    </button>
  )
}
