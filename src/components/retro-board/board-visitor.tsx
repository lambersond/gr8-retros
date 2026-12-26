'use client'

import { useState } from 'react'
import { isEqual } from 'lodash'
import {
  SessionContext,
  type SessionContextValue,
  useSession,
} from 'next-auth/react'
import { ServerGuestContext } from '@/hooks/auth-contexts'
import type { AnonymousUser } from '@/types'
import type { Session } from 'next-auth'

/**
 * Who the board is for, so that the server can draw it for them. By itself
 * next-auth only knows once the browser has asked, so until then this passes on
 * the session that the server read.
 *
 * Not with a second SessionProvider: next-auth keeps its state in one place for
 * the whole page, and the two would overwrite each other's.
 */
export function BoardVisitor({
  session,
  guest,
  children,
}: Readonly<{
  session: Session | null
  guest?: AnonymousUser
  children: React.ReactNode
}>) {
  const live = useSession()
  const latest =
    live.status === 'loading' ? toContextValue(session, live.update) : live

  // Every answer is a new object, even if only its expiry date changed. That is
  // no reason to draw the whole board again. (It leaves an outdated `update`,
  // which nothing on the board calls.)
  const [visitor, setVisitor] = useState(latest)
  if (!isEqual(visitor.data?.user, latest.data?.user)) setVisitor(latest)

  return (
    <ServerGuestContext value={guest}>
      <SessionContext value={visitor}>{children}</SessionContext>
    </ServerGuestContext>
  )
}

const toContextValue = (
  data: Session | null,
  update: SessionContextValue['update'],
): SessionContextValue =>
  data
    ? { data, status: 'authenticated', update }
    : { data, status: 'unauthenticated', update }
