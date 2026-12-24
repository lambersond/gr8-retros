import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { createBoardResolver, type CreateBoardFields } from './schema'
import { Form, Switch } from '@/components/common'
import { EmojiInput } from '@/components/emoji-completion'
import { describeFreeGuidedRetros } from '@/utils/guided-retros'
import type { Availability, CreateBoardFormProps } from './types'

export function CreateBoardForm({
  onSubmit,
  isSaving = false,
  guidedRetrosLeft,
}: Readonly<CreateBoardFormProps>) {
  const [availability, setAvailability] = useState<Availability>('idle')

  const {
    formState: { errors },
    handleSubmit,
    register,
    setValue,
    watch,
  } = useForm<CreateBoardFields>({
    resolver: createBoardResolver,
    defaultValues: { boardName: '', isGuided: false },
  })

  const {
    ref: rhfRef,
    onChange: rhfOnChange,
    ...rhfRest
  } = register('boardName')

  const boardName = watch('boardName')

  useEffect(() => {
    if (!boardName?.trim()) {
      setAvailability('idle')
      return
    }

    setAvailability('checking')

    const timeout = setTimeout(async () => {
      const response = await fetch(
        `/api/board/check?name=${encodeURI(boardName.trim())}`,
      )
      const { available } = await response.json()
      setAvailability(available ? 'available' : 'unavailable')
    }, 250)

    return () => clearTimeout(timeout)
  }, [boardName])

  const isSubmitDisabled = availability !== 'available' || isSaving

  return (
    <Form onSubmit={handleSubmit(fields => onSubmit(fields))}>
      <EmojiInput
        {...rhfRest}
        ref={rhfRef}
        label='Board Name'
        onChange={rhfOnChange}
        onValueChange={value =>
          setValue('boardName', value, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
        error={errors.boardName?.message}
        hint={<AvailabilityHint availability={availability} />}
      />

      <div className='mb-4'>
        <Switch
          {...register('isGuided')}
          label='Start as a guided retro'
          disabled={guidedRetrosLeft === 0}
        />
        {guidedRetrosLeft !== undefined && (
          <p className='text-xs text-text-secondary'>
            {describeFreeGuidedRetros(guidedRetrosLeft)}
          </p>
        )}
      </div>

      <div className='flex justify-end'>
        <button
          className='not-disabled:cursor-pointer rounded-lg bg-primary/90 px-4 py-2 text-sm font-medium text-white transition-colors hover:not-disabled:bg-primary disabled:cursor-not-allowed disabled:opacity-50'
          disabled={isSubmitDisabled}
          type='submit'
        >
          {isSaving ? 'Creating…' : 'Create board'}
        </button>
      </div>
    </Form>
  )
}

function AvailabilityHint({
  availability,
}: Readonly<{ availability: Availability }>) {
  const config: Partial<
    Record<Availability, { text: string; className: string }>
  > = {
    available: { text: '✓ Name is available', className: 'text-success' },
    checking: {
      text: 'Checking availability…',
      className: 'text-text-primary',
    },
    unavailable: { text: '✗ Name is already taken', className: 'text-danger' },
  }

  const hint = config[availability]
  if (!hint) return

  return <p className={`text-xs ${hint.className}`}>{hint.text}</p>
}
