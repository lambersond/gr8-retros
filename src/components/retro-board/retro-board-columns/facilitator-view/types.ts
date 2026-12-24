import type { LEFTOVER_REASONS } from './constants'
import type { CardGroupState } from '@/providers/retro-board/cards'
import type { ActionItem, Card } from '@/types'

export type FacilitatorItem =
  { kind: 'card'; data: Card } | { kind: 'group'; data: CardGroupState }

export type LeftoverReason = (typeof LEFTOVER_REASONS)[number]

/** An item that wasn't discussed, and why. */
export type Leftover = {
  item: FacilitatorItem
  reason: LeftoverReason
}

export type DiscussionSummary = {
  heading: string
  /** How many weren't discussed, and why; unset when that is none. */
  detail?: string
  leftovers: Leftover[]
}

export type LeftoverItemsProps = {
  leftovers: Leftover[]
  onDiscuss: (item: FacilitatorItem) => void
}

export type OpenActionItemProps = {
  actionItem: ActionItem
}

export type DiscussionWrapUpProps = {
  skippedIds: string[]
  onDiscuss: (item: FacilitatorItem) => void
  /** What else can be done from here, before ending the retro. */
  children: React.ReactNode
}
