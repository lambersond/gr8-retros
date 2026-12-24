import { useCard } from '@/components/card/use-card'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'
import type { OpenActionItemProps } from './types'

export function OpenActionItem({ actionItem }: Readonly<OpenActionItemProps>) {
  const { handleUpdateActionItem } = useCard({ cardId: actionItem.cardId })
  const { userPermissions } = useBoardPermissions()
  const { id, content, assignedTo } = actionItem

  return (
    <li>
      <button
        type='button'
        onClick={handleUpdateActionItem(id, content, assignedTo?.id)}
        disabled={!userPermissions['actionItems.restricted.canManage']}
        title='Edit action item'
        className='w-full rounded-lg border border-ai-border bg-ai-bg p-3 text-left enabled:cursor-pointer enabled:hover:border-ai-label'
      >
        <span className='block wrap-break-word text-text-primary'>
          {content}
        </span>
        <span className='text-xs text-text-secondary'>
          {assignedTo?.name ?? 'Unassigned'}
        </span>
      </button>
    </li>
  )
}
