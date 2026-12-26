import clsx from 'clsx'
import { CARD_PADDING, LINE_HEIGHT } from '@/utils/canvas/constants'
import type { NotePaperProps } from './types'
import './note-paper.css'

/** What a note is written on, before and after it is added. */
export function NotePaper({
  look,
  className,
  children,
}: Readonly<NotePaperProps>) {
  return (
    <div
      className={clsx('note-paper text-sm', className)}
      style={
        {
          '--note-paper': look.paper,
          '--note-ink': look.ink,
          // The border takes up part of the padding.
          padding: `${CARD_PADDING - 1}px ${CARD_PADDING - 1}px 0`,
          lineHeight: `${LINE_HEIGHT}px`,
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  )
}
