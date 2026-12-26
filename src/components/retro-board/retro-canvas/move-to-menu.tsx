import { usePopover } from '@/components/common'
import type { MoveToButtonProps } from './types'

const ITEM =
  'flex w-full cursor-pointer items-center justify-between gap-4 rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-text-primary/10'

export function MoveToMenu({ names, onMove }: Readonly<MoveToButtonProps>) {
  const { setOpen } = usePopover()
  const move = (quadrant?: number) => {
    setOpen(false)
    onMove(quadrant)
  }

  return (
    <ul className='max-w-72 rounded-lg border border-border-light bg-paper p-1 text-text-primary shadow-card-hover'>
      {names.map((name, quadrant) => (
        <li key={quadrant}>
          <button type='button' onClick={() => move(quadrant)} className={ITEM}>
            <span className='min-w-0 truncate'>{name}</span>
            <kbd
              aria-hidden
              className='text-xs text-text-secondary pointer-coarse:hidden'
            >
              {quadrant + 1}
            </kbd>
          </button>
        </li>
      ))}
      <li className='border-t border-border-light'>
        <button type='button' onClick={() => move()} className={ITEM}>
          Beside the chart
        </button>
      </li>
    </ul>
  )
}
