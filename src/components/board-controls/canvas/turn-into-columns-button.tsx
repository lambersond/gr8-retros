import { Columns3Cog } from 'lucide-react'
import { BoardControlItem } from '../board-control-item'
import { ControlButton } from './control-button'
import { usePopover } from '@/components/common'
import { useBoardCards } from '@/providers/retro-board/cards'
import type { ColumnSource } from './types'

/** There once there is something to make a column of. */
export function TurnIntoColumnsButton({
  source,
  onClick,
}: Readonly<{ source: ColumnSource; onClick: () => void }>) {
  const popover = usePopover()
  const { groups } = useBoardCards()
  if (source === 'groups' && Object.keys(groups).length === 0) return

  return (
    <BoardControlItem>
      <ControlButton
        icon={Columns3Cog}
        label={
          source === 'groups'
            ? 'Turn Groups Into Columns'
            : 'Turn Quadrants Into Columns'
        }
        onClick={() => {
          popover.setOpen(false)
          onClick()
        }}
      />
    </BoardControlItem>
  )
}
