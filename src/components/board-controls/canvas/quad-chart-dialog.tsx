import { Modal } from '@/components/common'
import { SaveFailedMessage } from '@/components/save-failed-message'
import { QUAD_CHARTS } from '@/constants/quad-charts'
import { useSave } from '@/hooks/use-save'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import { canvasUrl } from '@/utils/canvas/canvas-url'
import { saveJson } from '@/utils/save-json'
import type { QuadChart } from '@/types'

/** The quad charts there are. A click on one puts it behind everyone's notes. */
export function QuadChartDialog({
  onClose,
}: Readonly<{ onClose: () => void }>) {
  const { boardId, quadChart: last } = useBoardSettings()
  const { status, save } = useSave('ShowQuadChart')

  const show = (template: QuadChart['template']) =>
    save(
      () => saveJson(canvasUrl(boardId, 'quad-chart'), 'PUT', { template }),
      onClose,
    )

  return (
    <Modal
      isOpen
      title='Show a quad chart'
      subtitle={status === 'failed' && <SaveFailedMessage />}
      onClose={onClose}
    >
      <p className='text-sm text-text-primary'>
        It goes beside the notes, for everyone to sort them into its quadrants.
      </p>
      <ul className='my-3 flex flex-col gap-2'>
        {QUAD_CHARTS.map(({ template, label, quadrants }) => {
          const isLast = last?.template === template
          const names = isLast ? last.names : quadrants.map(({ name }) => name)
          return (
            <li key={template}>
              <button
                type='button'
                // Disabled, it would lose the focus, and Escape with it if this
                // fails. A second click does nothing.
                aria-disabled={status === 'saving'}
                onClick={() => show(template)}
                className='flex w-full cursor-pointer items-center gap-4 rounded-lg border border-border-light p-3 text-left text-text-primary hover:not-aria-disabled:bg-primary/10 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'
              >
                <span className='min-w-0 flex-1'>
                  <span className='block font-semibold'>{label}</span>
                  {isLast && (
                    <span className='block text-xs text-text-secondary'>
                      As you left it
                    </span>
                  )}
                </span>
                <span className='grid w-56 shrink-0 grid-cols-2 gap-px bg-border-dark p-px text-xs'>
                  {names.map((name, i) => (
                    <span key={i} className='truncate bg-paper px-2 py-1.5'>
                      {name}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {last && (
        <p className='text-sm text-text-secondary'>
          With another one, you start over: what is in this one goes beside it.
        </p>
      )}
    </Modal>
  )
}
