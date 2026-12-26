import { createContext } from 'react'
import type { AnonymousUser } from '@/types'

/** Whether people can sign in at all. From the root layout. */
export const AuthEnabledContext = createContext(false)

/** The guest that the server drew the page for, as their browser named them. */
export const ServerGuestContext = createContext<AnonymousUser | undefined>(
  undefined,
)
