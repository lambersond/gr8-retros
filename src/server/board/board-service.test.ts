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

  it('does not tell who wrote an anonymous card, except to who did', async () => {
    const card = { isAnonymous: true, creatorId: 'someone' }
    prismaMock.retroSession.findUnique.mockResolvedValue({
      id: 'board-1',
      settings: { id: 's', isPrivate: false, members: [] },
      cards: [card, { ...card, creatorId: 'me' }],
    } as never)

    await expect(getOpenBoardAgain('board-1')).resolves.toMatchObject({
      board: { cards: [{ creatorId: 'anonymous' }, { creatorId: 'me' }] },
    })
  })

  it.each([
    ['a facilitator', [{ role: 'FACILITATOR', user: { id: 'me' } }], true],
    ['a member', [{ role: 'MEMBER', user: { id: 'me' } }], false],
    ['a guest', [], false],
  ])('sends the invite link to %s: only who may copy it', async (...given) => {
    const [, mine, isSent] = given
    const invite = { token: 'secret' }
    const owner = { role: 'OWNER', user: { id: 'owner' } }
    prismaMock.retroSession.findUnique.mockResolvedValue({
      id: 'board-1',
      settings: { id: 's', invite, members: [owner, ...mine] },
      cards: [],
    } as never)

    const opened = await getOpenBoardAgain('board-1')

    expect(opened?.board?.settings?.invite).toEqual(isSent ? invite : undefined)
  })

  describe('getBoardForNotes', () => {
    const paid = ownedBy(PaymentTier.SUPPORTER)
    const free = ownedBy(PaymentTier.FREE)
    it.each([
      ['a canvas', paid, { isCanvas: true }],
      [
        'one with anonymous notes',
        { ...paid, canvasAnonymous: true },
        { isCanvas: true, isAnonymous: true },
      ],
      ['a locked one', free, { isCanvas: true, isLocked: true }],
      ['a board with columns', { ...free, isCanvas: false }, {}],
    ])('opens %s', async (_, settings, expected) => {
      given(settings)

      await expect(getBoardForNotes('board-1')).resolves.toEqual({
        board: {
          id: 'board-1',
          name: 'Sprint 42',
          isCanvas: false,
          isAnonymous: false,
          isLocked: false,
          ...expected,
        },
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
