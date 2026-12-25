'use client'

import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import Cookies from 'js-cookie'
import { noop } from 'lodash'
import {
  signIn as nextAuthSignIn,
  signOut as nextAuthSignOut,
  useSession,
} from 'next-auth/react'
import { AuthEnabledContext, ServerGuestContext } from './auth-contexts'
import { COOKIE_KEY_USER_NAME } from '@/constants'
import { PaymentTier } from '@/enums'
import {
  getOrCreateAnonymousId,
  getOrCreateAnonymousUser,
} from '@/utils/anonymous-user'
import { generateUsername } from '@/utils/username-generator'
import type { AnonymousUser } from '@/types'

export function useAuth() {
  const { data: session, status } = useSession()
  const isAuthEnabled = useContext(AuthEnabledContext)
  const serverGuest = useContext(ServerGuestContext)

  const [anonymousUser, setAnonymousUser] = useState<AnonymousUser | undefined>(
    () => {
      if (globalThis.window === undefined) return serverGuest
      return getOrCreateAnonymousUser()
    },
  )

  useEffect(() => {
    const authedName = session?.user?.name
    if (authedName && Cookies.get(COOKIE_KEY_USER_NAME) !== authedName) {
      Cookies.set(COOKIE_KEY_USER_NAME, authedName)
    }
  }, [session?.user?.name])

  const signOut = useCallback(async () => {
    if (globalThis.window !== undefined) {
      const newName = generateUsername()
      Cookies.set(COOKIE_KEY_USER_NAME, newName)
      setAnonymousUser({ id: getOrCreateAnonymousId(), name: newName })
    }

    await nextAuthSignOut()
  }, [])

  const effective = useMemo(() => {
    const isAuthenticated = status === 'authenticated' && !!session?.user?.id
    const id = isAuthenticated ? session.user.id : (anonymousUser?.id ?? '')
    const name =
      (isAuthenticated ? session.user.name : anonymousUser?.name) ??
      'Anonymous User'

    return { isAuthenticated, id, name }
  }, [anonymousUser?.id, anonymousUser?.name, session, status])

  const user = useMemo(() => {
    return {
      id: effective.id,
      name: effective.name,
      email: session?.user?.email ?? '',
      image: session?.user?.image ?? '/no-image.jpg',
      paymentTier: session?.user?.paymentTier ?? PaymentTier.FREE,
    }
  }, [effective.id, effective.name, session?.user])

  const apiEnabled = useMemo(() => {
    return {
      isLoading: status === 'loading',
      isAuthenticated: effective.isAuthenticated,
      isEnabled: true,
      session,
      signIn: nextAuthSignIn,
      signOut,
      status,
      user,
    }
  }, [effective.isAuthenticated, session, signOut, status, user])

  const apiDisabled = useMemo(() => {
    return {
      isAuthenticated: false,
      isLoading: false,
      isEnabled: false,
      session: {},
      signIn: noop,
      signOut: noop,
      user,
      status,
    }
  }, [status, user])

  return isAuthEnabled ? apiEnabled : apiDisabled
}
