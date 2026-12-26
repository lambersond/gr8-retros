/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import {
  groupCards,
  joinCardGroup,
  leaveCardGroup,
  mergeCardGroups,
} from './card-group-repository'

const DROP = {
  boardId: 'board-1',
  cardId: 'card-1',
  targetCardId: 'card-2',
  column: 'GOOD',
  position: 1,
}

const cardsAreIn = (groupId?: string, targetGroupId?: string) => {
  prismaMock.card.findFirst
    .mockResolvedValueOnce({ id: 'card-1', cardGroupId: groupId } as never)
    .mockResolvedValueOnce({
      id: 'card-2',
      content: 'Slow builds',
      cardGroupId: targetGroupId,
    } as never)
  prismaMock.cardGroup.create.mockResolvedValue({ id: 'new' } as never)
}

describe('server/card-group/card-group-repository', () => {
  beforeEach(() => {
    prismaMock.$transaction.mockImplementation((run: unknown) =>
      (run as (tx: typeof prismaMock) => Promise<unknown>)(prismaMock),
    )
    prismaMock.cardGroup.findUniqueOrThrow.mockImplementation((({
      where,
    }: {
      where: { id: string }
    }) => Promise.resolve({ id: where.id, cards: [] })) as never)
  })

  it.each([
    ['starts a group with two single cards', undefined, undefined, 'new'],
    ['joins the group the other card was just put in', undefined, 'g', 'g'],
    ['finds its own work done when tried again', 'g', 'g', 'g'],
    [
      'leaves alone a card that was just put in a group',
      'g',
      undefined,
      undefined,
    ],
  ])('%s', async (_, groupId, targetGroupId, expected) => {
    cardsAreIn(groupId, targetGroupId)

    const saved = await groupCards(DROP)

    expect(saved?.group.id).toBe(expected)
    expect(prismaMock.cardGroup.create).toHaveBeenCalledTimes(
      expected === 'new' ? 1 : 0,
    )
    expect(prismaMock.card.updateMany).toHaveBeenCalledTimes(expected ? 1 : 0)
  })

  // Taking the lock first is what makes two people take turns.
  it('looks at the cards only once it is its turn on the board', async () => {
    cardsAreIn()

    await groupCards(DROP)

    const [turn] = prismaMock.$executeRaw.mock.invocationCallOrder
    const [look] = prismaMock.card.findFirst.mock.invocationCallOrder
    expect(turn).toBeLessThan(look)
  })

  it('ends a group when one card is left, and says where both cards went', async () => {
    const cardGroup = {
      id: 'g',
      column: 'GOOD',
      retroSessionId: 'board-1',
      canvasX: 300,
      canvasY: 40,
    }
    prismaMock.card.findFirst.mockResolvedValueOnce({
      id: 'card-1',
      column: 'BAD',
      cardGroup,
    } as never)
    prismaMock.cardGroup.findFirst.mockResolvedValueOnce({
      ...cardGroup,
      cards: [{ id: 'card-2', column: 'GOOD' }],
    } as never)
    prismaMock.boardColumn.findMany.mockResolvedValue([
      { columnType: 'GOOD' },
      { columnType: 'BAD' },
    ] as never)
    prismaMock.card.aggregate.mockResolvedValue({ _max: {} } as never)
    prismaMock.cardGroup.aggregate.mockResolvedValue({ _max: {} } as never)

    const saved = await leaveCardGroup({
      boardId: 'board-1',
      cardId: 'card-1',
      fromGroupId: 'g',
      places: { 'card-1': { x: 700, y: 0 } },
    })

    expect(saved).toMatchObject({
      isEnded: true,
      restoredCards: [
        { cardId: 'card-1', column: 'BAD' },
        { cardId: 'card-2', column: 'GOOD' },
      ],
    })
    expect(prismaMock.cardGroup.delete).toHaveBeenCalledTimes(1)

    // On a canvas both are where the group was, unless there is a place for one.
    expect(prismaMock.card.update.mock.calls.map(([args]) => args)).toEqual([
      {
        where: { id: 'card-1' },
        data: expect.objectContaining({ canvasX: 300, canvasY: 40 }),
      },
      {
        where: { id: 'card-2' },
        data: expect.objectContaining({ canvasX: 300, canvasY: 40 }),
      },
    ])
    expect(prismaMock.card.updateMany).toHaveBeenCalledWith({
      where: { id: 'card-1', retroSessionId: 'board-1' },
      data: { canvasX: 700, canvasY: 0 },
    })
    const [placed] = prismaMock.card.updateMany.mock.invocationCallOrder
    const lastFreed = prismaMock.card.update.mock.invocationCallOrder.at(-1)
    expect(placed).toBeGreaterThan(lastFreed ?? Infinity)
  })

  it('says again that a group ended when that answer got lost', async () => {
    prismaMock.card.findFirst.mockResolvedValueOnce({
      id: 'card-1',
      cardGroupId: 'g',
    } as never)
    prismaMock.cardGroup.findFirst.mockResolvedValueOnce({ id: 'g' } as never)

    const saved = await joinCardGroup({
      boardId: 'board-1',
      cardId: 'card-1',
      cardGroupId: 'g',
      fromGroupId: 'old',
    })

    expect(saved?.ended).toEqual({ groupId: 'old', restoredCards: [] })
  })

  it('only says which cards a merge moved', async () => {
    prismaMock.cardGroup.findMany.mockResolvedValueOnce([
      { id: 'g', cards: [{ id: 'a' }] },
      { id: 'h', cards: [{ id: 'x' }] },
    ] as never)

    const saved = await mergeCardGroups({
      boardId: 'board-1',
      sourceGroupId: 'g',
      targetGroupId: 'h',
    })

    expect(saved?.movedCardIds).toEqual(['a'])
  })

  const boardId = 'board-1'
  it.each([
    ['grouping', () => groupCards(DROP)],
    [
      'joining',
      () => joinCardGroup({ boardId, cardId: 'c', cardGroupId: 'g' }),
    ],
    [
      'leaving',
      () => leaveCardGroup({ boardId, cardId: 'c', fromGroupId: 'g' }),
    ],
    [
      'merging',
      () =>
        mergeCardGroups({ boardId, sourceGroupId: 'g', targetGroupId: 'h' }),
    ],
  ])('only finds what is on this board when %s', async (_, change) => {
    prismaMock.cardGroup.findMany.mockResolvedValue([])

    await expect(change()).resolves.toBeUndefined()

    const lookups = [
      ...prismaMock.card.findFirst.mock.calls,
      ...prismaMock.cardGroup.findFirst.mock.calls,
      ...prismaMock.cardGroup.findMany.mock.calls,
    ].map(([query]) => query?.where?.retroSessionId)
    expect(new Set(lookups)).toEqual(new Set([boardId]))
  })
})
