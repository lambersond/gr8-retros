/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import { updateManyCardColumnTypes } from './card-repository'
import {
  deleteCardById,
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
    prismaMock.card.findUnique.mockResolvedValue(CARD as never)
    prismaMock.card.update.mockClear()

    await change()

    expect(prismaMock.card.update).toHaveBeenCalledWith(
      expect.objectContaining({ omit: { creatorId: true } }),
    )
  })

  it('keeps an upvote that is given again', async () => {
    const card = { ...CARD, upvotedBy: ['me'] }
    prismaMock.card.findUnique.mockResolvedValue(card as never)

    await upvoteCard({ cardId: 'card-1', userId: 'me', isUpvoted: true })

    expect(prismaMock.card.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ upvotedBy: ['me'] }),
      }),
    )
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
