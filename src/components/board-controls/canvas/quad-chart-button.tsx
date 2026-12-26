import { Grid2x2, Grid2x2X } from 'lucide-react'
import { ControlButton } from './control-button'
import { usePopover } from '@/components/common'
import { useSave } from '@/hooks/use-save'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { saveJson } from '@/utils/save-json'

/** Asks which quad chart to put behind the notes, or takes away the one there. */
export function QuadChartButton({
  onChoose,
}: Readonly<{ onChoose: () => void }>) {
  const popover = usePopover()
  const { boardId, quadChart } = useBoardSettings()
  const { status, save } = useSave('HideQuadChart')
  const close = () => popover.setOpen(false)

  if (!quadChart?.isOn) {
    return (
      <ControlButton
        icon={Grid2x2}
        label='Show Quad Chart'
        onClick={() => {
          close()
          onChoose()
        }}
      />
    )
  }

  const hide = () =>
    save(
      () =>
        saveJson(canvasUrl(boardId, 'quad-chart'), 'PUT', {
          // eslint-disable-next-line unicorn/no-null -- JSON leaves out undefined
          template: null,
        }),
      close,
    )

  return (
    <div className='w-full'>
      <ControlButton
        icon={Grid2x2X}
        label='Hide Quad Chart'
        isBusy={status === 'saving'}
        onClick={hide}
      />
      {status === 'failed' && (
        <p role='alert' className='px-2 text-xs text-danger'>
          It&apos;s still there. Please try again.
        </p>
      )}
    </div>
  )
}
