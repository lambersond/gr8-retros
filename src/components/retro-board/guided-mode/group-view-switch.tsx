import { Columns3, Shapes } from 'lucide-react'
import { useGroupView } from '../hooks/use-group-view'

// Swaps the guided Group step between the canvas and the columns, for this
// person only. Named after the view it goes to; the name shows from xl up.
export function GroupViewSwitch() {
  const { canSwitch, isCanvas, showCanvas, showColumns } = useGroupView()
  if (!canSwitch) return

  const Icon = isCanvas ? Columns3 : Shapes
  const label = isCanvas ? 'Show columns' : 'Show canvas'

  return (
    <button
      type='button'
      onClick={isCanvas ? showColumns : showCanvas}
      title={`${label} (only for you)`}
      aria-label={label}
      className='flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium whitespace-nowrap text-text-secondary hover:text-text-primary hover:bg-text-primary/10 transition-colors cursor-pointer'
    >
      <Icon className='size-4' />
      <span className='hidden xl:inline'>{label}</span>
    </button>
  )
}
