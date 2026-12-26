import { Columns3Cog } from 'lucide-react'
import { BoardControlItem } from '../board-control-item'
import { usePopover } from '@/components/common'
import { useBoardCards } from '@/providers/retro-board/cards'

/** There once there is a group to make a column of. */
export function TurnIntoColumnsButton({
  onClick,
}: Readonly<{ onClick: () => void }>) {
  const popover = usePopover()
  const { groups } = useBoardCards()
  if (Object.keys(groups).length === 0) return

  return (
    <BoardControlItem>
      <button
        type='button'
        onClick={() => {
          popover.setOpen(false)
          onClick()
        }}
        className='flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-primary/10'
      >
        <Columns3Cog aria-hidden className='size-4' />
        Turn Groups Into Columns
      </button>
    </BoardControlItem>
  )
}
