export interface CreateBoardProps {
  boardName: string
  ownerId: string
  /** Turns Guided Mode on, for a board made to run a guided retro. */
  isGuided?: boolean
}
