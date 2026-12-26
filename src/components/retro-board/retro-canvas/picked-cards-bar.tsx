import { X } from 'lucide-react'
import { MoveToButton } from './move-to-button'
import { NoteColors } from './note-colors'
import { Toolbar } from './toolbar'
import { useCard } from '@/components/card'
import { IconButton } from '@/components/common'
import { useAuth } from '@/hooks/use-auth'
import { useBoardCards } from '@/providers/retro-board/cards'
import type { CanvasAction, PickedCardsBarProps } from './types'
import type { CanvasBoard } from '@/utils/canvas/types'

const BUTTON =
  'h-9 max-w-56 shrink-0 truncate rounded-md px-3 text-sm font-semibold cursor-pointer'

function getActionLabel(action: CanvasAction, { groups }: CanvasBoard) {
  switch (action.type) {
    case 'group': {
      return `Group ${action.cards.length + 1} notes`
    }
    case 'join': {
      return `Add to ${groups.find(({ id }) => id === action.groupId)?.label}`
    }
    default: {
      return 'Remove from group'
    }
  }
}

/** What can be done with the cards someone has clicked. */
export function PickedCardsBar({
  board,
  pickedIds,
  paper,
  isColorPicked,
  action,
  onAct,
  onMove,
  onPickColor,
  onClear,
}: Readonly<PickedCardsBarProps>) {
  const { user } = useAuth()
  const { cards } = useBoardCards()
  const card = cards[pickedIds[0]]
  const { handleEdit, handleDelete } = useCard({
    cardId: card.id,
    currentUserId: user.id,
  })
  const isOwnCard = pickedIds.length === 1 && card.creatorId === user.id

  return (
    <Toolbar label='Picked notes'>
      {action ? (
        <button
          type='button'
          onClick={onAct}
          className={`${BUTTON} bg-primary/85 hover:bg-primary`}
        >
          {getActionLabel(action, board)}
        </button>
      ) : (
        <span className='px-2 text-sm leading-tight'>
          Pick another note to group them
        </span>
      )}
      {board.chart && (
        <MoveToButton names={board.chart.names} onMove={onMove} />
      )}
      <NoteColors
        paper={paper}
        isPicked={isColorPicked}
        className='mx-2 @max-5xl:order-last @max-5xl:basis-full @max-5xl:justify-center'
        onPick={onPickColor}
      />
      {isOwnCard && (
        <button
          type='button'
          onClick={handleEdit(card.content)}
          className={`${BUTTON} hover:bg-text-primary/10`}
        >
          Edit
        </button>
      )}
      {isOwnCard && !card.cardGroupId && (
        <button
          type='button'
          onClick={handleDelete}
          className={`${BUTTON} text-danger hover:bg-danger/10`}
        >
          Delete
        </button>
      )}
      <IconButton
        icon={X}
        tooltip='Clear'
        intent='text-secondary'
        onClick={onClear}
      />
    </Toolbar>
  )
}
