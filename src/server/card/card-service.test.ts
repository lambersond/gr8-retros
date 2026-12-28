/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import { updateManyCardColumnTypes } from './card-repository'
import {
  deleteCardById,
  deleteCompletedCardsOlderThanNDaysByBoardId,
  editCardContent,
  markCardDiscussed,
  upvoteCard,
} from './card-service'
import { publishMessageToChannel } from '@/lib/ably'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))
jest.mock('@/lib/auth-handlers', () => ({}))
jest.mock('@/server/board-access', () => ({}))

const CARD = {
  id: 'card-1',
  content: 'Slow builds',
  creatorId: 'me',
  retroSessionId: 'board-1',
  upvotedBy: [],
}

describe('server/card/card-service', () => {
  // The browser of whoever wrote the card doesn't, or everyone could tell.
  it.each([
    [
      'edited',
      () =>
        editCardContent({ cardId: 'card-1', userId: 'me', newContent: 'x' }),
      { type: 'UPDATE_CARD', patch: { content: 'Slow builds' } },
    ],
    ['deleted', () => deleteCardById('card-1', 'me'), { type: 'DELETE_CARD' }],
  ])(
    'tells everyone that a card was %s, but not by whom',
    async (_, change, { type, ...payload }) => {
      prismaMock.card.update.mockResolvedValue(CARD as never)
      prismaMock.card.delete.mockResolvedValue(CARD as never)

      await change()

      expect(publishMessageToChannel).toHaveBeenLastCalledWith('board-1', {
        data: { type, payload: { cardId: 'card-1', ...payload } },
      })
    },
  )

  it.each([
    ['upvotes it', () => upvoteCard({ cardId: 'card-1', userId: 'someone' })],
    [
      'marks it as discussed',
      () => markCardDiscussed({ cardId: 'card-1', isDiscussed: true }),
    ],
  ])('does not tell who wrote a card to someone who %s', async (_, change) => {
    prismaMock.$transaction.mockResolvedValue([1, CARD])

    await change()

    expect(prismaMock.card.update).toHaveBeenCalledWith(
      expect.objectContaining({ omit: { creatorId: true } }),
    )
  })

  // Others can be upvoting it right now.
  it('leaves it to the database who else has upvoted a card', async () => {
    prismaMock.$transaction.mockResolvedValue([1, CARD])

    await upvoteCard({ cardId: 'card-1', userId: 'me', isUpvoted: true })

    const [[sql, ...values]] = prismaMock.$executeRaw.mock.calls
    expect(String(sql)).toContain('UPDATE "Card" SET "upvotedBy"')
    expect(new Set(values)).toEqual(new Set([true, 'me', 'card-1']))
    expect(prismaMock.card.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ upvotedBy: expect.anything() }),
      }),
    )
  })

  it('keeps a card that was written long before it was discussed', async () => {
    jest.useFakeTimers({ now: new Date(2026, 0, 20, 12) })

    await deleteCompletedCardsOlderThanNDaysByBoardId('board-1', 7)
    jest.useRealTimers()

    const [[{ where } = {}]] = prismaMock.card.deleteMany.mock.calls
    expect(where).toMatchObject({
      isDiscussed: true,
      updatedAt: { lt: new Date(2026, 0, 13) },
    })
    expect(where).not.toHaveProperty('createdAt')
  })

  it('takes groups along when the type of a column changes', async () => {
    await updateManyCardColumnTypes('board-1', [{ from: 'GOOD', to: 'START' }])

    const move = {
      where: { retroSessionId: 'board-1', column: 'GOOD' },
      data: { column: 'START' },
    }
    expect(prismaMock.card.updateMany).toHaveBeenCalledWith(move)
    expect(prismaMock.cardGroup.updateMany).toHaveBeenCalledWith(move)
  })
})
