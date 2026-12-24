import { SECONDARY_ACTION } from './constants'
import { getItemId } from './utils'
import type { LeftoverItemsProps } from './types'

export function LeftoverItems({
  leftovers,
  onDiscuss,
}: Readonly<LeftoverItemsProps>) {
  if (leftovers.length === 0) return

  return (
    <section className='w-full'>
      <h3 className='mb-2 text-sm font-semibold text-text-primary'>
        Not discussed ({leftovers.length})
      </h3>
      <ul className='flex flex-col gap-2'>
        {leftovers.map(({ item, reason }) => {
          const label =
            item.kind === 'card' ? item.data.content : item.data.label
          return (
            <li
              key={getItemId(item)}
              className='flex items-center justify-between gap-3 rounded-lg border border-border-light bg-card p-3'
            >
              <div className='min-w-0'>
                <p className='wrap-break-word text-text-primary'>{label}</p>
                <p className='text-xs text-text-secondary first-letter:uppercase'>
                  {reason}
                </p>
              </div>
              <button
                type='button'
                onClick={() => onDiscuss(item)}
                aria-label={`Discuss Now: ${label}`}
                className={`${SECONDARY_ACTION} shrink-0`}
              >
                Discuss Now
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
