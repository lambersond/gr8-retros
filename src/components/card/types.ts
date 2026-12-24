import type { ActionItem, Comment } from '@/types'

export interface CardProps {
  canEdit?: boolean
  column: string
  content: string
  createdBy?: string
  creatorId?: string
  currentUserId?: string
  id: string
  isDiscussed?: boolean
  isUpvoted?: boolean
  upvotes?: number
  actionItems?: ActionItem[]
  comments?: Comment[]
  votes?: number
  isMergeTarget?: boolean
}

export type CardVotingProps = Pick<CardProps, 'id' | 'content' | 'upvotes'>

/** Picked until the votes are cast, Voted once they are recorded. */
export type VoteStatus = 'Picked' | 'Voted'

export type VoteBadgeProps = {
  status: VoteStatus
  /** How many of the user's votes are on it. */
  count: number
}

export type CardActionProps = {
  icon: React.ReactNode
  text: string
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  amount?: number
  textClasses?: string
  buttonClasses?: string
}
