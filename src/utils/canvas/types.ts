import type { Card, Column, Point } from '@/types'

export type { Places, Point } from '@/types'
export type Size = { width: number; height: number }
export type Rect = Point & Size

export type CanvasLayout = Record<string, Rect>
/** Something to find room for. */
export type Box = Rect & { id: string }

export type CanvasCard = Pick<Card, 'id' | 'content' | 'createdAt'> & {
  createdBy: string
  cardGroupId?: string
  /** Where it was put. Not used while it is in a group. */
  at: Point
  /** Only on this person's screen so far. */
  unsaved?: 'saving' | 'failed'
}
export type CanvasGroup = { id: string; label: string; at: Point }
export type CanvasBoard = { cards: CanvasCard[]; groups: CanvasGroup[] }

/** What it takes to work out where everything is. */
export type PlacedBoard = {
  cards: Omit<CanvasCard, 'createdBy' | 'unsaved'>[]
  groups: CanvasGroup[]
}

/** What it takes to work out the columns, for the preview and for real. */
export type CanvasOutline = {
  cards: { id: string; createdAt: Date; cardGroupId?: string | null }[]
  groups: CanvasGroup[]
}

export type PlannedColumn = Omit<
  Column,
  'id' | 'boardSettingsId' | 'createdAt' | 'updatedAt'
> & {
  /** The id of the group it was. */
  id?: string
  cardIds: string[]
}

/**
 * A note as it is sent to the server. The browser makes its id. Without a place,
 * as from a phone, the server finds one.
 */
export type NewNote = Partial<Point> & { id: string; content: string }
