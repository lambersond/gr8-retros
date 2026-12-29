import type { AUTO_COLOR } from './constants'
import type { NOTE_COLORS } from '@/constants/columns/themes'
import type { Card, Column, Point, QuadChart } from '@/types'

export type { Places, Point, QuadChart } from '@/types'
export type Size = { width: number; height: number }
export type Rect = Point & Size

export type NoteColor = (typeof NOTE_COLORS)[number]['name'] | typeof AUTO_COLOR
/** What color to give to which notes. */
export type NoteColors = Record<string, NoteColor>

/** What someone made of what a note says, until that is saved. */
export type NoteEdit = {
  content: string
  hasFailed?: boolean
  /** What the note still said when that failed. */
  instead?: string
}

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
  /** It is only on this person's screen so far. */
  unsaved?: 'saving' | 'failed'
  /** What it says now is only on this person's screen. */
  hasFailedEdit?: boolean
}
export type CanvasGroup = {
  id: string
  label: string
  column: string
  at: Point
}
export type CanvasBoard = {
  cards: CanvasCard[]
  groups: CanvasGroup[]
  /** The one that is on, if any. */
  chart?: QuadChart
}

/** What it takes to work out where everything is. */
export type PlacedBoard = {
  cards: Omit<CanvasCard, 'column' | 'createdBy' | 'color' | 'unsaved'>[]
  groups: Omit<CanvasGroup, 'column'>[]
  chart?: QuadChart
}

/** Somewhere to find a spot in. A quadrant says which way it grows if it is full. */
export type Area = Rect & { growsUp?: boolean }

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

/** The same for a canvas with a chart, which goes by where things are. */
export type SortedBoard = {
  cards: (CanvasOutline['cards'][number] & { at: Point })[]
  groups: CanvasGroup[]
  chart: QuadChart
}

/** A group that becomes a column, with the same id. */
export type GroupColumn = Omit<
  Column,
  'boardSettingsId' | 'createdAt' | 'updatedAt'
> & { cardIds: string[] }

/** A quadrant that becomes a column. */
export type QuadrantColumn = Omit<GroupColumn, 'id'> & {
  /** Its groups, and its notes that aren't in one, in the order they go in. */
  itemIds: string[]
}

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
