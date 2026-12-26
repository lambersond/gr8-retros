import type { AUTO_COLOR } from './constants'
import type { NOTE_COLORS } from '@/constants/columns/themes'
import type { Card, Column, Point } from '@/types'

export type { Places, Point } from '@/types'
export type Size = { width: number; height: number }
export type Rect = Point & Size

export type NoteColor = (typeof NOTE_COLORS)[number]['name'] | typeof AUTO_COLOR
/** What color to give to which notes. */
export type NoteColors = Record<string, NoteColor>

export type CanvasLayout = Record<string, Rect>
/** Something to find room for. */
export type Box = Rect & { id: string }

export type CanvasCard = Pick<
  Card,
  'id' | 'content' | 'createdAt' | 'column' | 'createdBy'
> & {
  /** The name of the one that was picked for it, if any. */
  color?: string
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
  cards: Omit<CanvasCard, 'column' | 'createdBy' | 'color' | 'unsaved'>[]
  groups: CanvasGroup[]
}

type InColumn = { column: string; position?: number | null }
/** Something from a board's columns. Without a place it is new to the canvas. */
export type ColumnBoard = {
  cards: (Omit<PlacedBoard['cards'][number], 'at'> &
    InColumn & { at?: Point })[]
  groups: (Omit<CanvasGroup, 'at'> & InColumn & { at?: Point })[]
}

/** What it takes to work out the columns, for the preview and for real. */
export type CanvasOutline = {
  cards: (Pick<Card, 'id' | 'createdAt' | 'column'> & {
    cardGroupId?: string | null
  })[]
  groups: CanvasGroup[]
}

/** A group that becomes a column, with the same id. */
export type GroupColumn = Omit<
  Column,
  'boardSettingsId' | 'createdAt' | 'updatedAt'
> & { cardIds: string[] }

/**
 * A note as it is sent to the server. The browser makes its id. Without a place,
 * as from a phone, the server finds one.
 */
export type NewNote = Partial<Point> & {
  id: string
  content: string
  color?: NoteColor
  /** It was when it was written, which holds even if it is saved later. */
  isAnonymous?: boolean
}
