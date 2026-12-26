import type { CreateBoardFields } from './schema'

export type CreateBoardFormProps = {
  onSubmit(fields: CreateBoardFields): void
  isSaving?: boolean
}

export type Availability = 'available' | 'unavailable' | 'checking' | 'idle'
