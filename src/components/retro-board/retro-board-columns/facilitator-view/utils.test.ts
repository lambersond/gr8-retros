import { getItems, summarizeDiscussion } from './utils'
import type { CardGroupState } from '@/providers/retro-board/cards'
import type { Card } from '@/types'

const card = (id: string, patch: Partial<Card> = {}) =>
  ({
    id,
    isDiscussed: false,
    upvotedBy: [],
    createdAt: new Date(2026, 0, 1),
    ...patch,
  }) as unknown as Card

const group = (id: string, cardIds: string[], votes = 0) =>
  ({ id, cardIds, votes }) as unknown as CardGroupState

const summarize = (
  cards: Card[],
  { groups = [] as CardGroupState[], skippedIds = [] as string[] } = {},
) => {
  const cardsById = Object.fromEntries(cards.map(c => [c.id, c]))
  const groupsById = Object.fromEntries(groups.map(g => [g.id, g]))
  return summarizeDiscussion(
    getItems(cardsById, groupsById),
    cardsById,
    skippedIds,
  )
}

const END = "That's the end of the list"

describe('components/retro-board/retro-board-columns/facilitator-view/utils', () => {
  it.each([
    [
      'a board with nothing but an emptied group',
      [],
      { groups: [group('g', [])] },
      'There are no cards to discuss',
      undefined,
    ],
    [
      'everything discussed',
      [
        card('a', { isDiscussed: true }),
        card('b', { isDiscussed: true, cardGroupId: 'g' }),
      ],
      { groups: [group('g', ['b'])] },
      'Every card has been discussed',
      undefined,
    ],
    [
      'cards skipped and cards nobody voted for',
      [card('a', { votes: 2 }), card('b'), card('c')],
      { skippedIds: ['card-a'] },
      END,
      '3 not discussed: 1 skipped, 2 without votes',
    ],
    [
      'a skipped group, which counts as one',
      [card('a', { cardGroupId: 'g' }), card('b', { cardGroupId: 'g' })],
      { groups: [group('g', ['a', 'b'])], skippedIds: ['group-g'] },
      END,
      '1 not discussed: 1 skipped',
    ],
    [
      'a card with votes that this tab filters out',
      [card('a', { votes: 1 })],
      {},
      END,
      '1 not discussed: 1 hidden by your filter',
    ],
  ])('sums up %s', (_, cards, options, heading, detail) => {
    expect(summarize(cards, options)).toEqual({ heading, detail })
  })
})
