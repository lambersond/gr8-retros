/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import { getBoardForNotes, getOpenBoardAgain } from './board-service'
import { PaymentTier } from '@/enums'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))
jest.mock('@/lib/auth-handlers', () => ({
  getSessionUserIdOrCookie: async () => 'me',
}))

const given = (settings: object) =>
  prismaMock.retroSession.findUnique.mockResolvedValue({
    id: 'board-1',
    name: 'Sprint 42',
    settings: { id: 's', isPrivate: false, isCanvas: true, ...settings },
  } as never)
const ownedBy = (paymentTier: PaymentTier) => ({
  members: [{ role: 'OWNER', user: { id: 'owner', paymentTier } }],
})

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

  describe('getBoardForNotes', () => {
    it.each([
      ['a canvas', ownedBy(PaymentTier.SUPPORTER), true, false],
      ['a locked canvas', ownedBy(PaymentTier.FREE), true, true],
      [
        'a board with columns',
        { ...ownedBy(PaymentTier.FREE), isCanvas: false },
        false,
        false,
      ],
    ])('opens %s', async (_, settings, isCanvas, isLocked) => {
      given(settings)

      await expect(getBoardForNotes('board-1')).resolves.toEqual({
        board: { id: 'board-1', name: 'Sprint 42', isCanvas, isLocked },
      })
    })

    it('is for members only on a private board', async () => {
      given({ ...ownedBy(PaymentTier.SUPPORTER), isPrivate: true })

      await expect(getBoardForNotes('board-1')).resolves.toEqual({
        access: expect.objectContaining({ boardName: 'Sprint 42' }),
      })
    })
  })
})
