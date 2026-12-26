/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { prismaMock } from '../../../../../jest.setup'
import { GET } from './route'
import { boardChannel } from '@/lib/channel-name'

const USER = 'cmg1x8k2p0000v8l4h3b2a1z9'
const OWN = { [`access-requests:${USER}`]: ['subscribe'] }

jest.mock('@/auth', () => ({
  auth: async () => ({ user: { id: 'cmg1x8k2p0000v8l4h3b2a1z9' } }),
}))
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: () => {} }),
}))

const boardExists = (id: string, settings = {}) =>
  prismaMock.retroSession.findUnique.mockImplementation((({
    where,
  }: {
    where: { id: string }
  }) =>
    Promise.resolve(
      where.id === id
        ? { id, settings: { members: [], ...settings } }
        : undefined,
    )) as never)

const ask = (board?: string, referer?: string) => {
  const url = new URL('https://retros.test/api/ably/token')
  if (board !== undefined) {
    url.searchParams.set('board', encodeURIComponent(board))
  }
  return GET(new NextRequest(url, { headers: referer ? { referer } : {} }))
}

const capabilityFor = async (...args: Parameters<typeof ask>) => {
  const response = await ask(...args)
  const { capability } = await response.json()
  return JSON.parse(capability)
}

describe('api/ably/token', () => {
  beforeAll(() => {
    process.env.ABLY_API_KEY = 'app.key:secret'
  })

  it.each(['Sprint 12', 'team: a & b', '80%20 rule', 'Sprint *1*'])(
    'reaches the board "%s" and nobody else’s',
    async id => {
      boardExists(id)

      expect(await capabilityFor(id)).toEqual({ ...OWN, [id]: ['*'] })
    },
  )

  it.each([
    ['is private', 'board-1', { isPrivate: true, ownerId: 'someone' }],
    ['is gone', 'another board', {}],
  ])('refuses when the board %s', async (_, id, settings) => {
    boardExists(id, settings)

    const { status } = await ask('board-1')

    expect(status).toBe(403)
  })

  // To Ably these stand for more than their own board.
  it.each(['*', '[*]*', '[Team A] Sprint', 'access-requests:someone'])(
    'reaches a board called "%s" by another name',
    async id => {
      boardExists(id)

      expect(await capabilityFor(id)).toEqual({
        ...OWN,
        [boardChannel(id)]: ['*'],
      })
    },
  )

  it('only reaches their own access requests without a board', async () => {
    boardExists('board-1', { isPrivate: true })

    expect(
      await capabilityFor('', 'https://retros.test/retro/board-1'),
    ).toEqual(OWN)
  })

  it.each([
    ['/retro/Sprint%2012?guest=true', { 'Sprint 12': ['*'] }],
    ['/retro/Sprint%2012/notes', { 'Sprint 12': ['*'] }],
    ['/me', {}],
  ])('goes by the page of an older tab: %s', async (page, board) => {
    boardExists('Sprint 12')

    expect(
      await capabilityFor(undefined, `https://retros.test${page}`),
    ).toEqual({ ...OWN, ...board })
  })

  it('is in the name of who asks, and has to be renewed soon', async () => {
    const response = await ask('')

    expect(await response.json()).toMatchObject({
      clientId: USER,
      ttl: 15 * 60 * 1000,
    })
  })

  it.each([
    ['gives', 'their own connection', USER, 200],
    ['refuses', 'that of someone else', 'someone', 403],
  ])('%s a new token for %s', async (_, __, connectedAs, status) => {
    const url = `https://retros.test/api/ably/token?board=&clientId=${connectedAs}`

    const response = await GET(new NextRequest(url))

    expect(response.status).toBe(status)
  })

  // Ably gives up on a refusal, but not on this.
  it('does not call it a refusal when the database is down', async () => {
    prismaMock.retroSession.findUnique.mockRejectedValue(new Error('down'))

    await expect(ask('board-1')).rejects.toThrow('down')
  })
})
