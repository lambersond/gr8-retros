import type { CardGroupState } from '@/providers/retro-board/cards'
import type { Card } from '@/types'

export type FacilitatorItem =
  { kind: 'card'; data: Card } | { kind: 'group'; data: CardGroupState }

export type DiscussionSummary = {
  heading: string
  /** How many weren't discussed, and why; unset when that is none. */
  detail?: string
}

export type DiscussionWrapUpProps = {
  skippedIds: string[]
  /** What else can be done from here, before ending the retro. */
  children: React.ReactNode
}
