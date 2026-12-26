import { X } from 'lucide-react'
import { IconButton } from '@/components/common'
import type { CanvasNoticeProps } from './types'

/** What just happened, also for those who can't see it. */
export function CanvasNotice({
  news,
  onShowChart,
  onClose,
}: Readonly<CanvasNoticeProps>) {
  return (
    // Always there, or a screen reader wouldn't notice what appears in it.
    <div role='status' className='contents'>
      {news && (
        <div
          // Said again if the same thing happens twice.
          key={news.id}
          // Or typing would end, and the button move away before the click.
          onMouseDown={event => event.preventDefault()}
          className='flex max-w-[92cqw] items-center gap-1 rounded-lg border border-border-light bg-paper px-3 py-1.5 text-sm text-text-primary shadow-card-hover'
        >
          {news.text}
          {news.canShowChart && (
            <>
              <button
                type='button'
                onClick={onShowChart}
                className='ml-2 h-8 cursor-pointer rounded-md bg-primary/85 px-3 font-semibold hover:bg-primary'
              >
                Show
              </button>
              <IconButton
                icon={X}
                tooltip='Close'
                intent='text-secondary'
                onClick={onClose}
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}
