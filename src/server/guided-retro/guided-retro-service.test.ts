/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import {
  getFreeRetrosLeft,
  getStatus,
  mayBeRunning,
  start,
} from './guided-retro-service'
import { BoardRole, PaymentTier } from '@/enums'
import { ForbiddenError } from '@/lib/errors'

const NOW = new Date('2026-12-23T12:00:00Z')
const { FREE, SUPPORTER } = PaymentTier

const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000)

const started = ({
  userId = 'me',
  freeNumber = undefined as number | undefined,
  boardId = 'elsewhere',
  startedAt = hoursAgo(1),
} = {}) => ({ userId, freeNumber, boardId, startedAt })

const ALL_USED = [1, 2, 3].map(freeNumber => started({ freeNumber }))

const given = ({
  role = BoardRole.FACILITATOR,
  mine = FREE,
  owners = FREE,
  starts = [],
}: {
  role?: BoardRole
  mine?: PaymentTier
  owners?: PaymentTier
  starts?: ReturnType<typeof started>[]
}) => {
  prismaMock.retroSession.findUnique.mockResolvedValue({
    id: 'board-1',
    settings: {
      id: 'settings-1',
      isPrivate: false,
      privateOpenAccess: false,
      ownerId: 'owner',
      members: [{ role, user: { id: 'me' } }],
    },
  } as never)
  prismaMock.user.findMany.mockResolvedValue([
    { id: 'me', paymentTier: mine },
    { id: 'owner', paymentTier: owners },
  ] as never)
  prismaMock.guidedRetroStart.findMany.mockResolvedValue(starts as never)
  prismaMock.$transaction.mockResolvedValue([{ count: 1 }])
}

const recorded = () =>
  prismaMock.guidedRetroStart.createMany.mock.calls.map(([args]) => args?.data)

describe('server/guided-retro/guided-retro-service', () => {
  beforeAll(() => {
    jest.useFakeTimers({ now: NOW })
  })
  afterAll(() => {
    jest.useRealTimers()
  })

  it('uses the next free one, and keeps guided mode on after an upgrade', async () => {
    given({ starts: [started({ freeNumber: 1 })] })

    await expect(start('board-1', 'me')).resolves.toEqual({
      access: 'free',
      remaining: 1,
    })
    expect(recorded()).toEqual([
      { userId: 'me', boardId: 'board-1', freeNumber: 2 },
    ])
    expect(prismaMock.boardSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { retroSessionId: 'board-1' },
        data: { isGuidedModeEnabled: true },
      }),
    )
  })

  it.each([
    ['none are left', { starts: ALL_USED }, 'used-up'],
    [
      'anyone started here in the last day, even with none left',
      {
        starts: [...ALL_USED, started({ userId: 'ann', boardId: 'board-1' })],
      },
      'restart',
    ],
  ])('records nothing when %s', async (_, situation, access) => {
    given(situation)

    await expect(start('board-1', 'me')).resolves.toMatchObject({ access })
    expect(recorded()).toEqual([])
    expect(prismaMock.boardSettings.update).not.toHaveBeenCalled()
  })

  it("remembers a start the starter's plan covers, without counting it", async () => {
    given({ mine: SUPPORTER })

    await expect(start('board-1', 'me')).resolves.toEqual({
      access: 'included',
      remaining: 3,
    })
    expect(recorded()).toEqual([
      { userId: 'me', boardId: 'board-1', freeNumber: undefined },
    ])
  })

  it('only remembers one on a board whose owner pays', async () => {
    given({ owners: SUPPORTER })

    await expect(start('board-1', 'me')).resolves.toMatchObject({
      access: 'included',
    })
    expect(prismaMock.guidedRetroStart.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { userId: 'me', boardId: 'board-1' } }),
    )
    expect(recorded()).toEqual([])
    expect(prismaMock.boardSettings.update).not.toHaveBeenCalled()
  })

  it.each([
    [24, 'restart'],
    [25, 'free'],
  ])('%s hours after a start here, access is %s', async (hours, access) => {
    given({
      starts: [
        started({
          freeNumber: 1,
          boardId: 'board-1',
          startedAt: hoursAgo(hours),
        }),
      ],
    })

    await expect(getStatus('board-1', 'me')).resolves.toEqual({
      access,
      remaining: 2,
    })
  })

  it('counts a double click once', async () => {
    given({})
    // The other click got its row in between this one's check and its write.
    prismaMock.$transaction.mockImplementationOnce((() => {
      given({ starts: [started({ freeNumber: 1, boardId: 'board-1' })] })
      return Promise.resolve([{ count: 0 }])
    }) as never)

    await expect(start('board-1', 'me')).resolves.toEqual({
      access: 'restart',
      remaining: 2,
    })
  })

  it('may still be running for a week, also on a board with a space in its name', async () => {
    prismaMock.guidedRetroStart.findFirst.mockResolvedValue({
      id: '1',
    } as never)

    await expect(mayBeRunning('My%20retro')).resolves.toBe(true)
    expect(prismaMock.guidedRetroStart.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { boardId: 'My retro', startedAt: { gte: hoursAgo(7 * 24) } },
      }),
    )
  })

  it('needs a facilitator', async () => {
    given({ role: BoardRole.MEMBER })

    await expect(start('board-1', 'me')).rejects.toThrow(ForbiddenError)
    expect(recorded()).toEqual([])
  })

  it.each([
    [FREE, 2],
    [SUPPORTER, undefined],
  ])('someone on %s has %s left', async (mine, left) => {
    given({ mine })
    prismaMock.guidedRetroStart.count.mockResolvedValue(1)

    await expect(getFreeRetrosLeft('me')).resolves.toBe(left)
  })
})
