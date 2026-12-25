import clsx from 'clsx'
import { Columns3, Lock, StickyNote, Waypoints } from 'lucide-react'
import { PaymentTierBadge } from '@/components/badges'
import { PaymentTier } from '@/enums'
import { describeFreeGuidedRetros } from '@/utils/guided-retros'
import type { BoardTypePickerProps } from './types'

export function BoardTypePicker({
  registration,
  guidedRetrosLeft,
  includesCanvas = false,
}: Readonly<BoardTypePickerProps>) {
  const choices = [
    {
      value: 'standard',
      Icon: Columns3,
      label: 'Standard board',
      description: 'Columns that everyone adds cards to.',
    },
    {
      value: 'guided',
      Icon: Waypoints,
      label: 'Guided retro',
      description: 'Takes everyone through it one step at a time.',
      note:
        guidedRetrosLeft === undefined
          ? undefined
          : describeFreeGuidedRetros(guidedRetrosLeft),
      isDisabled: guidedRetrosLeft === 0,
    },
    {
      value: 'canvas',
      Icon: StickyNote,
      label: 'Canvas',
      description:
        'Put notes anywhere and group them, then turn the groups into columns.',
      isDisabled: !includesCanvas,
      needsPlan: !includesCanvas,
    },
  ]

  return (
    <fieldset className='mb-4 flex flex-col gap-2'>
      <legend className='mb-1 text-sm font-medium text-text-primary'>
        Type of board
      </legend>
      {choices.map(
        ({
          value,
          Icon,
          label,
          description,
          note,
          isDisabled = false,
          needsPlan = false,
        }) => (
          <label
            key={value}
            className={clsx(
              'flex items-start gap-3 rounded-lg border border-border-light bg-card px-3 py-2 text-text-primary has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-primary',
              isDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            <input
              type='radio'
              value={value}
              disabled={isDisabled}
              aria-describedby={`board-type-${value}`}
              aria-label={label}
              className='mt-1 accent-primary'
              {...registration}
            />
            <Icon
              aria-hidden
              className={clsx(
                'mt-0.5 size-5 shrink-0 text-primary',
                isDisabled && 'opacity-50',
              )}
            />
            <span className='min-w-0 flex-1 text-sm'>
              <span className='flex items-center gap-1.5 font-semibold'>
                <span className={clsx(isDisabled && 'opacity-60')}>
                  {label}
                </span>
                {needsPlan && (
                  <>
                    <Lock aria-hidden className='size-3.5 text-primary' />
                    <PaymentTierBadge
                      tier={PaymentTier.SUPPORTER}
                      redirectToPlans
                    />
                  </>
                )}
              </span>
              <span
                id={`board-type-${value}`}
                className='block text-xs text-text-secondary'
              >
                {description}
                {note && <span className='block'>{note}</span>}
              </span>
            </span>
          </label>
        ),
      )}
    </fieldset>
  )
}
