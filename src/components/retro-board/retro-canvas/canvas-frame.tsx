import clsx from 'clsx'
import { GroupName } from './group-name'
import { GROUP_HEADER } from '@/utils/canvas/constants'
import type { FrameNode } from './types'
import type { NodeProps } from '@xyflow/react'

export function CanvasFrame({
  id,
  data: { label, count, isLocked, isTarget },
}: Readonly<NodeProps<FrameNode>>) {
  return (
    <div
      className={clsx(
        'size-full rounded-xl border-2 bg-card text-text-primary',
        isTarget
          ? 'border-warning outline-3 outline-offset-2 outline-warning'
          : 'border-border-dark',
      )}
    >
      <div
        className='flex items-center gap-1 px-1.5'
        style={{ height: GROUP_HEADER - 4 }}
      >
        {isLocked ? (
          <span className='min-w-0 flex-1 truncate px-1 text-base font-semibold'>
            {label}
          </span>
        ) : (
          <GroupName groupId={id} name={label} />
        )}
        <span className='text-xs text-text-secondary'>×{count}</span>
      </div>
    </div>
  )
}
