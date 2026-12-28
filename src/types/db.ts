import type { Places, Point } from './canvas'

interface CardId {
  cardId: string
}

export type CreateCardParams = {
  boardId: string
  column: string
  content: string
  creatorId: string
  creatorName?: string
}

export interface MarkCardDiscussedParams extends CardId {
  isDiscussed: boolean
}

export interface AddActionItemParams extends CardId {
  actionItemContent: string
}

export interface UpvoteCardParams extends CardId {
  userId: string
  /** Not said by a page from before that was sent along: the opposite, then. */
  isUpvoted?: boolean
}

export interface EditCardContentParams extends CardId {
  newContent: string
  userId: string
}

export interface CreateActionItemParams {
  boardId: string
  item: {
    cardId: string
    content: string
    createdBy: string
    assignedToId?: string
  }
}

export interface MarkDoneActionItemParams {
  actionItemId: string
  isDone: boolean
}

export interface UpdateCardPositionParams {
  cardId: string
  position: number
  column?: string
}

// Where a card landed after leaving a group: back in the column it came from,
// or the group's column if that one no longer exists.
export interface RestoredCard {
  cardId: string
  column: string
  position: number
}

// A card someone moved. `fromGroupId` is the group they took it out of, if any:
// when it is no longer there, somebody else got to it first.
interface MovedCardParams {
  boardId: string
  cardId: string
  fromGroupId?: string
  /** On a canvas: where to put what this leaves on its own. */
  places?: Places
}

export interface GroupCardsParams extends MovedCardParams {
  /** The card it was dropped on. */
  targetCardId: string
  /** Where the group goes in the columns, and its name, if this starts one. */
  column: string
  position: number
  label?: string
  /** Where it goes on a canvas. */
  at?: Point
}

export interface JoinCardGroupParams extends MovedCardParams {
  cardGroupId: string
}

export interface LeaveCardGroupParams extends MovedCardParams {
  fromGroupId: string
}

export interface MergeCardGroupsParams {
  boardId: string
  /** The group that was dropped, which ends. */
  sourceGroupId: string
  targetGroupId: string
  label?: string
}

export interface EditCardGroupParams {
  cardGroupId: string
  label?: string
  position?: number
  column?: string
}
