import { createContext, use } from 'react'

const QuadrantActionsCtx = createContext<{
  /** Opens the box for a new note in it. */
  addNoteIn: (quadrant: number) => void
}>({ addNoteIn: () => {} })

/** For the quadrants, which React Flow renders and only gives their own data. */
export const QuadrantActions = QuadrantActionsCtx.Provider
export const useQuadrantActions = () => use(QuadrantActionsCtx)
