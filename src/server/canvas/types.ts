import type { NewNote, Places, QuadChart } from '@/utils/canvas/types'

export type AddNotesParams = {
  boardId: string
  creatorId: string
  creatorName: string
  notes: NewNote[]
}

export type DeleteNotesParams = {
  boardId: string
  creatorId: string
  ids: string[]
  places: Places
}

/** What to call one of the quadrants, of the chart that was on by then. */
export type QuadrantName = {
  template: QuadChart['template']
  quadrant: number
  name: string
}
