import { Columns3, StickyNote } from 'lucide-react'
import { ControlButton } from './control-button'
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

  const switchView = () =>
    save(
      () =>
        saveJson(canvasUrl(boardId, 'view'), 'PUT', { isCanvas: !isCanvas }),
      () => popover.setOpen(false),
    )

  return (
    <div className='w-full'>
      <ControlButton
        icon={isCanvas ? Columns3 : StickyNote}
        label={isCanvas ? 'Back to Columns' : 'Open Board Canvas'}
        isBusy={status === 'saving'}
        onClick={switchView}
      />
      {status === 'failed' && (
        <p role='alert' className='px-2 text-xs text-danger'>
          It didn&apos;t switch. Please try again.
        </p>
      )}
    </div>
  )
}
