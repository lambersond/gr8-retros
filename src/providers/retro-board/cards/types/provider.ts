import type { BoardCardsFilterOptions, BoardCardsSortOptions } from '../enums'
import type { Card, CardGroup, RestoredCard } from '@/types'

export type CardGroupState = CardGroup & {
  cardIds: string[]
  isGeneratingLabel?: boolean
  votes?: number
}

/**
 * Why cards couldn't be grouped: it wasn't saved, or somebody else had moved
 * them in the meantime.
 */
export type GroupingProblem = 'failed' | 'changed'

export type GroupingOutcome = 'saved' | GroupingProblem

/** A group that is no more, and where its cards went. */
export type EndedGroup = { groupId: string; restoredCards: RestoredCard[] }

export type BoardCardsState = {
  cards: Record<string, Card>
  groups: Record<string, CardGroupState>
  sort: BoardCardsSortOptions
  filter: BoardCardsFilterOptions
  /** Who voted for each card and group, once voting has closed. */
  votingResults?: Record<string, string[]>
}
