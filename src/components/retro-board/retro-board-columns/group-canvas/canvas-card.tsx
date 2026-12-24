import clsx from 'clsx'
import { CARD_FOOTER, CARD_PADDING, LINE_HEIGHT } from './constants'
import type { CardNode } from './types'
import type { NodeProps } from '@xyflow/react'

export function CanvasCard({
  data: { card, look, showAuthor, isPicked, isTarget },
}: Readonly<NodeProps<CardNode>>) {
  return (
    <div
      className={clsx(
        'min-h-full rounded-md border border-l-4 text-sm text-text-primary shadow-card select-none',
        isTarget && 'ring-3 ring-warning',
        isPicked && 'ring-3 ring-primary',
      )}
      style={{
        // The borders take up part of the padding.
        padding: `${CARD_PADDING - 1}px ${CARD_PADDING - 1}px 0 ${CARD_PADDING - 4}px`,
        lineHeight: `${LINE_HEIGHT}px`,
        backgroundColor: look.titleBg,
        borderColor: `color-mix(in srgb, ${look.titleText} 35%, ${look.titleBg})`,
        borderLeftColor: look.titleText,
      }}
    >
      <p
        className={clsx(
          'wrap-anywhere whitespace-pre-line',
          card.isDiscussed && 'line-through',
        )}
      >
        {card.content}
      </p>
      <p
        className='flex justify-between gap-2 text-xs'
        style={{ color: look.titleText, lineHeight: `${CARD_FOOTER}px` }}
      >
        <span className='truncate'>
          {[look.emoji, look.label].filter(Boolean).join(' ')}
        </span>
        {showAuthor && (
          <span className='truncate italic'>{card.createdBy}</span>
        )}
      </p>
    </div>
  )
}
