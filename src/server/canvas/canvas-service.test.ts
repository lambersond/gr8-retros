/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import {
  addNotes,
  movePlaces,
  requireCanvasPlan,
  requireUnlocked,
  turnIntoColumns,
} from './canvas-service'
import { BoardRole, PaymentTier } from '@/enums'
import { publishMessageToChannel } from '@/lib/ably'
import { ForbiddenError } from '@/lib/errors'
import { LANE_WIDTH } from '@/utils/canvas/constants'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))

const { FREE, SUPPORTER } = PaymentTier

const given = ({
  isCanvas = true,
  owners = SUPPORTER,
  role = BoardRole.MEMBER,
}: {
  isCanvas?: boolean
  owners?: PaymentTier
  role?: BoardRole
}) => {
  const board = {
    id: 'board-1',
    settings: {
      id: 'settings-1',
      isCanvas,
      isPrivate: false,
      privateOpenAccess: false,
      ownerId: 'owner',
      members: [{ role, user: { id: 'me' } }],
    },
  }
  prismaMock.retroSession.findUnique.mockResolvedValue(board as never)
  prismaMock.boardMember.findFirst.mockResolvedValue({
    user: { paymentTier: owners },
  } as never)
  return board as never
}

const NOTES = [{ id: 'n', content: 'Slow builds', x: 0, y: 0 }]
const add = () =>
  addNotes({
    boardId: 'board-1',
    creatorId: 'me',
    creatorName: 'Ann',
    notes: NOTES,
  })

describe('server/canvas/canvas-service', () => {
  beforeEach(() => {
    jest.mocked(publishMessageToChannel).mockClear()
    prismaMock.$transaction.mockImplementation((run: unknown) =>
      (run as (tx: typeof prismaMock) => Promise<unknown>)(prismaMock),
    )
    prismaMock.card.createMany.mockClear()
    prismaMock.card.findMany.mockResolvedValue([{ id: 'n' }] as never)
    prismaMock.card.aggregate.mockResolvedValue({
      _max: { position: 2 },
    } as never)
    prismaMock.cardGroup.aggregate.mockResolvedValue({
      _max: { position: 0 },
    } as never)
    prismaMock.cardGroup.findMany.mockResolvedValue([])
    prismaMock.boardColumn.findMany.mockResolvedValue([])
  })

  it('takes a plan to make a canvas', async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ paymentTier: FREE } as never)
      .mockResolvedValueOnce({ paymentTier: SUPPORTER } as never)

    await expect(requireCanvasPlan('me')).rejects.toThrow(ForbiddenError)
    await expect(requireCanvasPlan('me')).resolves.toBeUndefined()
  })

  it.each([
    ['a canvas while its owner has a plan', {}, true],
    ['no canvas without that', { owners: FREE }, false],
    ['a free board with columns', { isCanvas: false, owners: FREE }, true],
  ])('lets people change %s', async (_, situation, isAllowed) => {
    const change = requireUnlocked(given(situation))
    await (isAllowed
      ? expect(change).resolves.toBeUndefined()
      : expect(change).rejects.toThrow(ForbiddenError))
  })

  it('saves nothing on a locked canvas', async () => {
    given({ owners: FREE })

    await expect(add()).rejects.toThrow(ForbiddenError)
    await expect(
      movePlaces('board-1', 'me', { n: { x: 0, y: 0 } }),
    ).rejects.toThrow(ForbiddenError)

    expect(prismaMock.card.createMany).not.toHaveBeenCalled()
    expect(publishMessageToChannel).not.toHaveBeenCalled()
  })

  it.each([
    ['the one column of a canvas', ['NOTES'], 'NOTES'],
    ['the loose notes, once it has columns', ['COLUMN_1', 'NOTES'], 'NOTES'],
    ['the last column otherwise', ['COLUMN_1', 'COLUMN_2'], 'COLUMN_2'],
  ])('adds notes to %s and tells everyone', async (_, types, column) => {
    given({})
    prismaMock.boardColumn.findMany.mockResolvedValue(
      types.map(columnType => ({ columnType })) as never,
    )

    await expect(add()).resolves.toEqual([{ id: 'n' }])

    const [args] = prismaMock.card.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({
      data: [{ id: 'n', column, creatorId: 'me', createdBy: 'Ann' }],
      skipDuplicates: true,
    })
    expect(publishMessageToChannel).toHaveBeenCalledWith('board-1', [
      { data: { type: 'ADD_CARD', payload: { id: 'n' } } },
    ])
  })

  it('finds a free place for a note from a phone', async () => {
    given({})
    const there = { content: '', canvasX: 24, canvasY: 24 }
    prismaMock.card.findMany.mockResolvedValueOnce([there] as never)

    await addNotes({
      boardId: 'board-1',
      creatorId: 'me',
      creatorName: 'Ann',
      notes: [
        { id: 'phone', content: 'Flaky tests' },
        { id: 'laptop', content: 'Slow builds', x: 900, y: 0 },
      ],
    })

    const [args] = prismaMock.card.createMany.mock.lastCall ?? []
    expect(args).toMatchObject({
      data: [
        { id: 'phone', canvasX: 24 + LANE_WIDTH, canvasY: 24 },
        { id: 'laptop', canvasX: 900, canvasY: 0 },
      ],
    })
  })

  it('makes a column of each group, without a plan too', async () => {
    given({ role: BoardRole.FACILITATOR, owners: FREE })
    prismaMock.boardSettings.findUnique.mockResolvedValue({
      id: 'settings-1',
    } as never)
    const createdAt = new Date()
    prismaMock.card.findMany.mockResolvedValue([
      { id: 'grouped', cardGroupId: 'g', createdAt },
      { id: 'loose', createdAt },
    ] as never)
    prismaMock.cardGroup.findMany.mockResolvedValue([
      { id: 'g', label: 'Builds', canvasX: 0, canvasY: 0 },
    ] as never)

    await turnIntoColumns('board-1', 'me')

    const [columns] = prismaMock.boardColumn.createMany.mock.lastCall ?? []
    expect(columns?.data).toMatchObject([
      { label: 'Builds', columnType: 'COLUMN_1' },
      { label: 'Everything else', columnType: 'NOTES' },
    ])
    expect(prismaMock.$executeRaw).toHaveBeenLastCalledWith(
      expect.anything(),
      ['grouped', 'loose'],
      ['COLUMN_1', 'NOTES'],
      [1, 1],
    )
    expect(prismaMock.boardSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isCanvas: false } }),
    )
  })

  it('only tells everyone again when somebody else was first', async () => {
    given({ role: BoardRole.FACILITATOR })
    // eslint-disable-next-line unicorn/no-null -- what Prisma answers
    prismaMock.boardSettings.findUnique.mockResolvedValue(null)
    prismaMock.boardColumn.deleteMany.mockClear()

    await turnIntoColumns('board-1', 'me')

    expect(prismaMock.boardColumn.deleteMany).not.toHaveBeenCalled()
    expect(publishMessageToChannel).toHaveBeenCalledWith('board-1', {
      data: { type: 'BOARD_CHANGED' },
    })
  })
})
