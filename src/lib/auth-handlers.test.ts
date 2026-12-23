/**
 * @jest-environment node
 */
import {
  getSessionUserIdOrCookie,
  withAccount,
  withUser,
} from './auth-handlers'
import type { NextRequest } from 'next/server'

const mockAuth = jest.fn()
const mockCookies: Record<string, string> = {}

jest.mock('@/auth', () => ({ auth: () => mockAuth() }))
jest.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name in mockCookies ? { name, value: mockCookies[name] } : undefined,
  }),
}))

const GUEST = '019b4c1e-7a10-7c3e-8a55-0123456789ab'
const ACCOUNT = 'cmg1x8k2p0000v8l4h3b2a1z9'

const arrive = (caller: { cookieId?: string; sessionId?: string }) => {
  for (const name of Object.keys(mockCookies)) delete mockCookies[name]
  mockCookies['gr8retros.userName'] = 'Sleepy Otter'
  if (caller.cookieId) mockCookies['gr8retros.userId'] = caller.cookieId
  mockAuth.mockResolvedValue(
    caller.sessionId
      ? { user: { id: caller.sessionId, name: 'Olive' } }
      : undefined,
  )
}

const call = async (wrap: typeof withUser) => {
  const handler = jest.fn(async (_req, _context, user) => Response.json(user))
  const response = await wrap(handler as never)({} as NextRequest, {})
  return { status: response.status, user: handler.mock.lastCall?.[2] }
}

describe('lib/auth-handlers', () => {
  it.each([
    ['a guest', { cookieId: GUEST }, { id: GUEST, name: 'Sleepy Otter' }],
    ['an account', { sessionId: ACCOUNT }, { id: ACCOUNT, name: 'Olive' }],
    [
      'an account, whatever its cookie says',
      { sessionId: ACCOUNT, cookieId: GUEST },
      { id: ACCOUNT, name: 'Olive' },
    ],
  ])('withUser lets in %s', async (_, caller, user) => {
    arrive(caller)

    await expect(call(withUser)).resolves.toEqual({ status: 200, user })
    await expect(getSessionUserIdOrCookie()).resolves.toBe(user.id)
  })

  it.each([
    ["someone else's account id in the cookie", { cookieId: ACCOUNT }],
    ['no cookie and no session', {}],
  ])('identifies nobody from %s', async (_, caller) => {
    arrive(caller)

    await expect(call(withUser)).resolves.toEqual({ status: 401 })
    await expect(call(withAccount)).resolves.toEqual({ status: 401 })
    await expect(getSessionUserIdOrCookie()).resolves.toBe('temp-user')
  })

  it('withAccount turns guests away and lets accounts in', async () => {
    arrive({ cookieId: GUEST })
    await expect(call(withAccount)).resolves.toEqual({ status: 401 })

    arrive({ sessionId: ACCOUNT, cookieId: GUEST })
    await expect(call(withAccount)).resolves.toEqual({
      status: 200,
      user: { id: ACCOUNT, name: 'Olive' },
    })
  })
})
