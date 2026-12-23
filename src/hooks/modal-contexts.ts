import { type Dispatch, createContext } from 'react'
import type { ModalAction, ModalMap, ModalState } from '@/types/modals'

// Apart from the provider, which loads every modal: the modals read these
// through useModals, and importing the provider for that would be circular.
export const ModalStateCtx = createContext<ModalState | undefined>(undefined)
export const ModalDispatchCtx = createContext<
  Dispatch<ModalAction<keyof ModalMap>> | undefined
>(undefined)
