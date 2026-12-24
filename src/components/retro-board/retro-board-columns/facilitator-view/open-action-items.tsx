import { OpenActionItem } from './open-action-item'
import { useBoardCards } from '@/providers/retro-board/cards'

/** What the team still has to do, from every card on the board. */
export function OpenActionItems() {
  const { cards } = useBoardCards()
  const actionItems = Object.values(cards)
    .flatMap(card => card.actionItems ?? [])
    .filter(actionItem => !actionItem.isDone)

  if (actionItems.length === 0) return

  return (
    <section className='w-full'>
      <h3 className='mb-2 text-sm font-semibold text-text-primary'>
        Open action items ({actionItems.length})
      </h3>
      <ul className='flex flex-col gap-2'>
        {actionItems.map(actionItem => (
          <OpenActionItem key={actionItem.id} actionItem={actionItem} />
        ))}
      </ul>
    </section>
  )
}
