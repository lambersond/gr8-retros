/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import { getOpenBoardAgain } from './board-service'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))
jest.mock('@/lib/auth-handlers', () => ({
  getSessionUserIdOrCookie: async () => 'me',
}))

describe('server/board/board-service', () => {
  it('does not bring back a deleted board for a tab that still has it open', async () => {
    // eslint-disable-next-line unicorn/no-null -- what Prisma answers
    prismaMock.retroSession.findUnique.mockResolvedValue(null)

    await expect(getOpenBoardAgain('board-1')).resolves.toBeUndefined()

    expect(prismaMock.retroSession.upsert).not.toHaveBeenCalled()
  })

  it('still asks whether this person may open the board', async () => {
    const settings = { id: 's', isPrivate: true, ownerId: 'owner', members: [] }
    prismaMock.retroSession.findUnique.mockResolvedValue({
      id: 'board-1',
      settings,
    } as never)

    await expect(getOpenBoardAgain('board-1')).resolves.toMatchObject({
      authorized: false,
      board: undefined,
    })
  })
})
