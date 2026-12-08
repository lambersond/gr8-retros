import { createContext } from 'react'
import type { FacilitatorDiceContextValue } from './types'

export const FacilitatorDiceContext = createContext<
  FacilitatorDiceContextValue | undefined
>(undefined)
