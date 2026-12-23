'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Cookies from 'js-cookie'
import { noop } from 'lodash'
import {
  signIn as nextAuthSignIn,
  signOut as nextAuthSignOut,
  useSession,
} from 'next-auth/react'
import { useFeatureFlags } from './use-feature-flags'
import { COOKIE_KEY_LAST_ACCOUNT_ID, COOKIE_KEY_USER_NAME } from '@/constants'
import { PaymentTier } from '@/enums'
import {
  getOrCreateAnonymousId,
  getOrCreateAnonymousUser,
} from '@/utils/anonymous-user'
import { generateUsername } from '@/utils/username-generator'

type AnonymousUser = { id: string; name: string }

export function useAuth() {
  const { data: session, status } = useSession()
  const {
    flags: { isAuthEnabled },
  } = useFeatureFlags()

  const [anonymousUser, setAnonymousUser] = useState<AnonymousUser | undefined>(
    () => {
      if (globalThis.window === undefined) return
      return getOrCreateAnonymousUser()
    },
  )
  const [lastAccountId] = useState(() =>
    Cookies.get(COOKIE_KEY_LAST_ACCOUNT_ID),
  )

  useEffect(() => {
    const authedId = session?.user?.id
    const authedName = session?.user?.name

    if (authedId) {
      if (Cookies.get(COOKIE_KEY_LAST_ACCOUNT_ID) !== authedId) {
        Cookies.set(COOKIE_KEY_LAST_ACCOUNT_ID, authedId)
      }
      if (authedName && Cookies.get(COOKIE_KEY_USER_NAME) !== authedName) {
        Cookies.set(COOKIE_KEY_USER_NAME, authedName)
      }
      return
    }

    if (status === 'unauthenticated') Cookies.remove(COOKIE_KEY_LAST_ACCOUNT_ID)
  }, [session?.user?.id, session?.user?.name, status])

  const signOut = useCallback(async () => {
    if (globalThis.window !== undefined) {
      const newName = generateUsername()
      Cookies.set(COOKIE_KEY_USER_NAME, newName)
      Cookies.remove(COOKIE_KEY_LAST_ACCOUNT_ID)
      setAnonymousUser({ id: getOrCreateAnonymousId(), name: newName })
    }

    await nextAuthSignOut()
  }, [])

  const effective = useMemo(() => {
    const isAuthenticated = status === 'authenticated' && !!session?.user?.id

    // While the session loads, a returning user keeps the id they are about to
    // get, so their own cards and controls don't flash as someone else's.
    const pendingId = status === 'loading' ? lastAccountId : undefined
    const id = isAuthenticated
      ? session.user.id
      : (pendingId ?? anonymousUser?.id ?? '')
    const name =
      (isAuthenticated ? session.user.name : anonymousUser?.name) ??
      'Anonymous User'

    return { isAuthenticated, id, name }
  }, [anonymousUser?.id, anonymousUser?.name, lastAccountId, session, status])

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
