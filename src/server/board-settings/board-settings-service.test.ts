/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import {
  claimBoardSettings,
  resetBoardSettings,
  transferBoardOwnership,
  updateSettingById,
} from './board-settings-service'
import { BoardRole, PaymentTier } from '@/enums'
import { publishMessageToChannel } from '@/lib/ably'
import { canvasService } from '@/server/canvas'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))
jest.mock('@/server/canvas', () => ({
  canvasService: { endCanvas: jest.fn() },
}))

const member = (id: string, role: BoardRole, paymentTier: PaymentTier) => ({
  id,
  paymentTier,
  boards: [{ settingsId: 'settings-1', role }],
})

const USERS = [
  member('owner', BoardRole.OWNER, PaymentTier.CHAMPION),
  member('admin', BoardRole.ADMIN, PaymentTier.FREE),
  member('supporter', BoardRole.ADMIN, PaymentTier.SUPPORTER),
]

describe('server/board-settings/board-settings-service', () => {
  beforeEach(() => {
    jest.mocked(canvasService.endCanvas).mockClear()
    prismaMock.boardSettings.update.mockReset()
    prismaMock.boardColumn.createMany.mockClear()
    prismaMock.user.findUnique.mockImplementation((({
      where,
    }: {
      where: { id: string }
    }) => Promise.resolve(USERS.find(user => user.id === where.id))) as never)
    prismaMock.$transaction.mockImplementation((run: unknown) =>
      (run as (tx: typeof prismaMock) => Promise<never>)(prismaMock),
    )
  })

  // The answer goes on to everyone who has the board open.
  it('only gives the name of someone who claims a board', async () => {
    await claimBoardSettings('settings-1', 'supporter')

    const [args] = prismaMock.boardSettings.update.mock.lastCall ?? []
    expect(args?.include?.members).toHaveProperty('select.user.select', {
      id: true,
      name: true,
    })
  })

  it('turns off what a free new owner does not get, but not Guided Mode', async () => {
    prismaMock.boardSettings.update.mockResolvedValue({
      retroSessionId: 'board-1',
      isCanvas: true,
    } as never)

    await expect(
      transferBoardOwnership('settings-1', 'admin', 'owner'),
    ).resolves.toMatchObject({ success: true })

    expect(prismaMock.boardSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          ownerId: 'admin',
          isCanvasEnabled: false,
          cardGroupingEnabled: false,
          aiCardGroupNamingEnabled: false,
          isAiSummaryEnabled: false,
        },
      }),
    )
    expect(canvasService.endCanvas).toHaveBeenCalledWith('board-1')
  })

  it('leaves everyone on the canvas if the new owner has a plan for it', async () => {
    prismaMock.boardSettings.update.mockResolvedValue({
      retroSessionId: 'board-1',
      isCanvas: true,
    } as never)

    await transferBoardOwnership('settings-1', 'supporter', 'owner')

    const [args] = prismaMock.boardSettings.update.mock.lastCall ?? []
    expect(args?.data).not.toHaveProperty('isCanvasEnabled')
    expect(canvasService.endCanvas).not.toHaveBeenCalled()
  })

  it.each([
    ['refuses a setting above the plan', PaymentTier.SUPPORTER, true, 0],
    ['also when written in another way', PaymentTier.FREE, { set: true }, 0],
    ['turns on what the plan includes', PaymentTier.BELIEVER, true, 1],
    ['turns off anything', PaymentTier.FREE, false, 1],
  ])('%s', async (_, paymentTier, isAiSummaryEnabled, times) => {
    prismaMock.boardMember.findFirst.mockResolvedValue({
      user: { paymentTier },
    } as never)
    prismaMock.boardSettings.update.mockResolvedValue({} as never)

    const result = await updateSettingById('settings-1', 'owner', {
      isAiSummaryEnabled,
    })

    expect('error' in result).toBe(times === 0)
    expect(prismaMock.boardSettings.update).toHaveBeenCalledTimes(times)
  })

  it.each([
    ['takes everyone off the canvas with its setting', true, 1],
    ['has nobody to take off it in the columns', false, 0],
  ])('%s', async (_, isCanvas, times) => {
    prismaMock.boardSettings.update.mockResolvedValue({
      retroSessionId: 'board-1',
      isCanvas,
    } as never)

    await updateSettingById('settings-1', 'owner', { isCanvasEnabled: false })

    expect(canvasService.endCanvas).toHaveBeenCalledTimes(times)
  })

  it.each([
    ['the usual columns', 0, 4],
    ['one for the notes too, if there are any', 2, 5],
  ])(
    'resets to Guided Mode on, the canvas off and %s',
    async (_, notes, columns) => {
      prismaMock.boardSettings.update.mockResolvedValue({
        retroSessionId: 'board-1',
      } as never)
      prismaMock.card.count.mockResolvedValue(notes)
      prismaMock.cardGroup.count.mockResolvedValue(0)
      prismaMock.boardSettings.findUniqueOrThrow.mockResolvedValue({
        retroSessionId: 'board-1',
        members: [],
      } as never)

      await expect(
        resetBoardSettings('settings-1', 'owner'),
      ).resolves.toHaveProperty('settings')

      expect(prismaMock.boardSettings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isGuidedModeEnabled: true,
            isCanvasEnabled: false,
            canvasAnonymous: false,
            isCanvas: false,
          }),
        }),
      )
      const [args] = prismaMock.boardColumn.createMany.mock.lastCall ?? []
      expect(args?.data).toHaveLength(columns)
      expect(publishMessageToChannel).toHaveBeenLastCalledWith('board-1', {
        data: { type: 'BOARD_CHANGED' },
      })
    },
  )
})
