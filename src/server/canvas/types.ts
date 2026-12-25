import type { NewNote } from '@/utils/canvas/types'

export type AddNotesParams = {
  boardId: string
  creatorId: string
  creatorName: string
  notes: NewNote[]
}
