/**
 * @jest-environment node
 */
import { POST } from './route'
import { ForbiddenError } from '@/lib/errors'
import type { NextRequest } from 'next/server'

const mockStart = jest.fn()

jest.mock('@/auth', () => ({ auth: async () => ({ user: { id: 'me' } }) }))
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: () => {} }),
}))
jest.mock('@/server/guided-retro', () => ({
  guidedRetroService: { start: (...args: unknown[]) => mockStart(...args) },
}))

const post = async () => {
  const params = Promise.resolve({ boardId: 'board-1' })
  const { status } = await POST({} as NextRequest, { params })
  return status
}

describe('POST /api/board/[boardId]/guided-retro', () => {
  it.each([
    ['free', 200],
    ['restart', 200],
    ['included', 200],
    ['used-up', 403],
  ])('answers %s with %s', async (access, status) => {
    mockStart.mockResolvedValue({ access, remaining: 0 })

    await expect(post()).resolves.toBe(status)
    expect(mockStart).toHaveBeenCalledWith('board-1', 'me')
  })

  it('refuses someone who may not start one', async () => {
    mockStart.mockRejectedValue(new ForbiddenError())

    await expect(post()).resolves.toBe(403)
  })
})
