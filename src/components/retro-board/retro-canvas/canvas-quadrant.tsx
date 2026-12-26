import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { EditableName } from './editable-name'
import { useQuadrantActions } from './quadrant-actions'
import { useRenameQuadrant } from './use-rename-quadrant'
import { MAX_QUADRANT_NAME, QUADRANT_HEADER } from '@/utils/canvas/constants'
import type { QuadrantNode } from './types'
import type { NodeProps } from '@xyflow/react'

// Large enough to read, and the button to hit, with the whole chart in view.
const NAME = 'text-[32px] leading-12 font-semibold'

export function CanvasQuadrant({
  data: { template, quadrant, name, hint, count, isLocked, isTarget },
}: Readonly<NodeProps<QuadrantNode>>) {
  const { addNoteIn } = useQuadrantActions()
  const rename = useRenameQuadrant(quadrant)

  return (
    <div
      className={clsx(
        'size-full border-2 text-text-primary',
        isTarget
          ? // The outline is for high contrast, where the colors are gone.
            'border-warning bg-warning/10 forced-colors:outline-10 forced-colors:-outline-offset-10'
          : 'border-border-dark bg-card/60',
      )}
    >
      <div
        className='flex items-center gap-3 pr-1 pl-3'
        style={{ height: QUADRANT_HEADER - 4 }}
      >
        {rename && !isLocked ? (
          <div className='nopan pointer-events-auto flex min-w-0 items-center'>
            <EditableName
              // What was typed for one chart isn't for the next.
              key={template}
              name={name}
              label='Quadrant name'
              maxLength={MAX_QUADRANT_NAME}
              className={`h-12 ${NAME}`}
              onRename={rename}
            />
          </div>
        ) : (
          <span className={`min-w-0 truncate px-1 ${NAME}`}>{name}</span>
        )}
        <span className='min-w-0 flex-1 truncate text-xl text-text-secondary'>
          {hint}
        </span>
        {count > 0 && (
          <span className='text-2xl text-text-secondary'>×{count}</span>
        )}
        {!isLocked && (
          <button
            type='button'
            aria-label={`Add note to ${name}`}
            title='Add note'
            onClick={() => addNoteIn(quadrant)}
            className='nopan pointer-events-auto flex size-15 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-text-primary/10'
          >
            <Plus aria-hidden className='size-10' />
          </button>
        )}
      </div>
    </div>
  )
}
