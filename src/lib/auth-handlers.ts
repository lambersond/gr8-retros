import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { COOKIE_KEY_USER_ID, COOKIE_KEY_USER_NAME } from '@/constants'
import { ForbiddenError } from '@/lib/errors'
import { isAnonymousId } from '@/utils/anonymous-id'

type User = {
  id: string
  name: string
}

type AuthenticatedHandlerWithContext<T = any> = (
  req: NextRequest,
  context: T,
  user: User,
) => Promise<NextResponse>

type Caller = User & { isGuest: boolean }

// The signed-in account, or else the guest named by the browser's cookie. Only
// the session proves who someone is; the cookie is whatever the browser sent.
async function getCaller(): Promise<Caller | undefined> {
  const [session, cookieStore] = await Promise.all([auth(), cookies()])
  const guestId = cookieStore.get(COOKIE_KEY_USER_ID)?.value
  const guestName = cookieStore.get(COOKIE_KEY_USER_NAME)?.value

  if (session?.user?.id) {
    return {
      id: session.user.id,
      name: session.user.name || guestName || 'Anonymous User',
      isGuest: false,
    }
  }

  if (!isAnonymousId(guestId)) return
  return { id: guestId, name: guestName || 'Anonymous User', isGuest: true }
}

const unauthorized = () =>
  NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

async function handleAs<T>(
  caller: Caller | undefined,
  handler: AuthenticatedHandlerWithContext<T>,
  req: NextRequest,
  context: T,
) {
  if (!caller) return unauthorized()

  try {
    return await handler(req, context, { id: caller.id, name: caller.name })
  } catch (error) {
    if (!(error instanceof ForbiddenError)) throw error
    return NextResponse.json({ error: error.message }, { status: 403 })
  }
}

/** For what guests may do too, such as adding cards to a public board. */
export function withUser<T = any>(handler: AuthenticatedHandlerWithContext<T>) {
  return async (req: NextRequest, context: T) =>
    handleAs(await getCaller(), handler, req, context)
}

/** For what needs an account: roles, ownership, invitations, billing. */
export function withAccount<T = any>(
  handler: AuthenticatedHandlerWithContext<T>,
) {
  return async (req: NextRequest, context: T) => {
    const caller = await getCaller()
    return handleAs(caller?.isGuest ? undefined : caller, handler, req, context)
  }
}

export function isSelf(userId: string, resourceUserId: string) {
  return userId === resourceUserId
}

export const getSessionUserIdOrCookie = async () => {
  const caller = await getCaller()
  return caller?.id ?? 'temp-user'
}
