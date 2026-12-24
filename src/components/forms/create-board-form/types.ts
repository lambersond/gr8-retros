import type { CreateBoardFields } from './schema'
import type { UseFormRegisterReturn } from 'react-hook-form'

export type CreateBoardFormProps = {
  onSubmit(fields: CreateBoardFields): void
  isSaving?: boolean
  /** Undefined for someone whose plan includes guided retros. */
  guidedRetrosLeft?: number
  includesCanvas?: boolean
}

export type BoardTypePickerProps = Pick<
  CreateBoardFormProps,
  'guidedRetrosLeft' | 'includesCanvas'
> & { registration: UseFormRegisterReturn }

export type Availability = 'available' | 'unavailable' | 'checking' | 'idle'
