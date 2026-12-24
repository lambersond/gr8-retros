import clsx from 'clsx'
import {
  CARD_FOOTER,
  CARD_PADDING,
  LINE_HEIGHT,
} from '@/utils/canvas/constants'
import type { CardNode } from './types'
import type { NodeProps } from '@xyflow/react'

export function CanvasCard({
  data: { card, look, showAuthor, isPicked, isTarget },
}: Readonly<NodeProps<CardNode>>) {
  const hasFailed = card.unsaved === 'failed'

  return (
    <div
      className={clsx(
        'flex min-h-full flex-col rounded-md border border-l-4 text-sm text-text-primary shadow-card select-none',
        isTarget && 'ring-3 ring-warning',
        isPicked && 'ring-3 ring-primary',
        hasFailed && 'ring-2 ring-danger',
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
      <p className='wrap-anywhere whitespace-pre-line'>{card.content}</p>
      <p
        className={clsx(
          'mt-auto truncate text-right text-xs italic',
          hasFailed && 'text-danger',
        )}
        style={{
          color: hasFailed ? undefined : look.titleText,
          lineHeight: `${CARD_FOOTER}px`,
        }}
      >
        {hasFailed ? 'Not saved' : showAuthor && card.createdBy}
      </p>
    </div>
  )
}
