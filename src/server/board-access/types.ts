import type { BoardRole } from '@/enums'

/** What decides who can open a board. */
export type BoardAccessSettings = {
  isPrivate: boolean
  privateOpenAccess: boolean
  ownerId: string | null
  members: { user: { id: string } }[]
}

/** A board as seen by one user: `members` holds at most that user. */
export type BoardForUser = {
  id: string
  settings:
    | (BoardAccessSettings & {
        id: string
        isCanvas: boolean
        isAiSummaryEnabled: boolean
        members: { role: BoardRole; user: { id: string } }[]
      })
    | null
}
