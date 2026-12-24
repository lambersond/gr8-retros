import clsx from 'clsx'
import { GROUP_HEADER } from './constants'
import { GroupName } from './group-name'
import type { FrameNode } from './types'
import type { NodeProps } from '@xyflow/react'

export function CanvasFrame({
  id,
  data: { label, count, isTarget },
}: Readonly<NodeProps<FrameNode>>) {
  return (
    <div
      className={clsx(
        'size-full rounded-xl border-2 bg-card text-text-primary',
        isTarget ? 'border-warning ring-3 ring-warning' : 'border-border-dark',
      )}
    >
      <div
        className='flex items-center gap-1 px-1.5'
        style={{ height: GROUP_HEADER - 4 }}
      >
        <GroupName groupId={id} name={label} />
        <span className='text-xs text-text-secondary'>×{count}</span>
      </div>
    </div>
  )
}
