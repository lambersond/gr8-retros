import type { NewNote, QuadChart } from '@/utils/canvas/types'

export type AddNotesParams = {
  boardId: string
  creatorId: string
  creatorName: string
  notes: NewNote[]
}

/** What to call one of the quadrants, of the chart that was on by then. */
export type QuadrantName = {
  template: QuadChart['template']
  quadrant: number
  name: string
}
