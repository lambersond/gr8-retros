import { Columns3, StickyNote } from 'lucide-react'
import { usePopover } from '@/components/common'
import { useSave } from '@/hooks/use-save'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { saveJson } from '@/utils/save-json'

/** Takes everyone to the canvas, or from there back to the columns. */
export function SwitchViewButton() {
  const popover = usePopover()
  const { boardId, isCanvas } = useBoardSettings()
  const { status, save } = useSave('SwitchView')
  const Icon = isCanvas ? Columns3 : StickyNote

  const switchView = () =>
    save(
      () =>
        saveJson(canvasUrl(boardId, 'view'), 'PUT', { isCanvas: !isCanvas }),
      () => popover.setOpen(false),
    )

  return (
    <div className='w-full'>
      <button
        type='button'
        onClick={switchView}
        disabled={status === 'saving'}
        className='flex items-center gap-2 w-full text-sm font-semibold cursor-pointer rounded-md px-2 py-1.5 transition-colors hover:not-disabled:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50'
      >
        <Icon aria-hidden className='size-4' />
        {isCanvas ? 'Back to Columns' : 'Open Board Canvas'}
      </button>
      {status === 'failed' && (
        <p role='alert' className='px-2 text-xs text-danger'>
          It didn&apos;t switch. Please try again.
        </p>
      )}
    </div>
  )
}
