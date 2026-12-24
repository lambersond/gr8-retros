import type { ColumnInfo } from '@/components/column-badge'
import type { Card, Column } from '@/types'
import type { Node } from '@xyflow/react'

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
export type Rect = Point & Size

/** Where people have put cards and groups, by id. */
export type Positions = Record<string, Point>
export type CanvasLayout = Record<string, Rect>
/** Something to find room for. What has been placed by hand goes first. */
export type Box = Rect & { id: string; isPlaced: boolean }

export type CanvasCard = Pick<
  Card,
  'id' | 'content' | 'column' | 'createdAt' | 'createdBy' | 'isDiscussed'
> & {
  cardGroupId?: string
  /** Unset until someone moves it. Not used while it is in a group. */
  at?: Point
}
export type CanvasGroup = { id: string; label: string; at?: Point }
export type CanvasBoard = {
  columns: string[]
  cards: CanvasCard[]
  groups: CanvasGroup[]
}

/** A card and the group it was in when it was picked up, if any. */
export type MovedCard = { cardId: string; fromGroupId?: string }
export type HeldItem = { id: string; fromGroupId?: string }
export type Held = HeldItem & { position: Point; targetId?: string }

/** `places` is where things go once they are on their own. */
export type CanvasAction = { places: Positions } & (
  | { type: 'move' }
  | { type: 'leave'; cards: MovedCard[] }
  | { type: 'join'; cards: MovedCard[]; groupId: string }
  | { type: 'group'; cards: MovedCard[]; targetCardId: string; at: Point }
  | { type: 'merge'; groupId: string; targetGroupId: string }
)

export type CardNode = Node<
  {
    card: CanvasCard
    look: ColumnInfo
    showAuthor: boolean
    isPicked: boolean
    isTarget: boolean
  },
  'card'
>
// Not 'group': React Flow ships a node of that name and styles it.
export type FrameNode = Node<
  { label: string; count: number; isTarget: boolean },
  'frame'
>
export type CanvasNode = CardNode | FrameNode

export type AddCardButtonProps = {
  column: Column
  colors: Pick<ColumnInfo, 'titleBg' | 'titleText'>
}
