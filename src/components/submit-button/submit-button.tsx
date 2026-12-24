import clsx from 'clsx'
import type { SubmitButtonProps } from './types'

export function SubmitButton({
  disabled = false,
  isSaving = false,
}: Readonly<SubmitButtonProps>) {
  const isInert = disabled || isSaving

  return (
    <button
      type='submit'
      disabled={disabled}
      aria-disabled={isInert}
      className={clsx(
        'w-full p-4 rounded-lg text-text-primary font-bold uppercase text-xl',
        isInert
          ? 'bg-primary/40 cursor-not-allowed'
          : 'bg-primary/85 hover:bg-primary cursor-pointer',
      )}
    >
      {isSaving ? 'Saving…' : 'Submit'}
    </button>
  )
}
