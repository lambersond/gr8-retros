import clsx from 'clsx'
import { CircleAlert } from 'lucide-react'
import { NotePaper } from './note-paper'
import { CARD_FOOTER } from '@/utils/canvas/constants'
import type { CardNode } from './types'
import type { NodeProps } from '@xyflow/react'

// Not rings: those are shadows, which are gone in high contrast.
const OUTLINE = 'outline-3 outline-offset-2'

export function CanvasCard({
  data: { card, look, showAuthor, isPicked, isTarget },
}: Readonly<NodeProps<CardNode>>) {
  const hasFailed = card.unsaved === 'failed' || card.hasFailedEdit

  return (
    <NotePaper
      look={look}
      className={clsx(
        'flex min-h-full flex-col select-none',
        isTarget && `${OUTLINE} outline-warning`,
        isPicked && !isTarget && `${OUTLINE} outline-primary`,
        hasFailed && !isPicked && `${OUTLINE} outline-dashed outline-danger`,
      )}
    >
      <p className='wrap-anywhere whitespace-pre-line'>{card.content}</p>
      <p
        // Clear of the corner that curls up.
        className='mt-auto flex justify-between gap-2 pr-3.5 text-xs text-[color-mix(in_srgb,var(--note-ink)_80%,var(--note-paper))]'
        style={{ lineHeight: `${CARD_FOOTER}px` }}
      >
        {hasFailed && (
          <span className='flex shrink-0 items-center gap-1 font-semibold'>
            <CircleAlert aria-hidden className='size-3.5' />
            Not saved
          </span>
        )}
        {showAuthor && !hasFailed && (
          <span className='truncate italic'>{card.createdBy}</span>
        )}
        {look.from && (
          <span className='max-w-1/2 shrink-0 truncate'>{look.from}</span>
        )}
      </p>
    </NotePaper>
  )
}
