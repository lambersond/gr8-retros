import type { CreateBoardFields } from './schema'

export type CreateBoardFormProps = {
  onSubmit(fields: CreateBoardFields): void
  isSaving?: boolean
  /** Undefined for someone whose plan includes guided retros. */
  guidedRetrosLeft?: number
}

export type Availability = 'available' | 'unavailable' | 'checking' | 'idle'
