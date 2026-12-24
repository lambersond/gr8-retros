/**
 * @jest-environment node
 */
import { prismaMock } from '../../../jest.setup'
import {
  resetBoardSettings,
  transferBoardOwnership,
} from './board-settings-service'
import { BoardRole, PaymentTier } from '@/enums'

jest.mock('@/lib/ably', () => ({ publishMessageToChannel: jest.fn() }))

const member = (id: string, role: BoardRole, paymentTier: PaymentTier) => ({
  id,
  paymentTier,
  boards: [{ settingsId: 'settings-1', role }],
})

const USERS = [
  member('owner', BoardRole.OWNER, PaymentTier.CHAMPION),
  member('admin', BoardRole.ADMIN, PaymentTier.FREE),
]

describe('server/board-settings/board-settings-service', () => {
  beforeEach(() => {
    prismaMock.boardSettings.update.mockReset()
    prismaMock.user.findUnique.mockImplementation((({
      where,
    }: {
      where: { id: string }
    }) => Promise.resolve(USERS.find(user => user.id === where.id))) as never)
    prismaMock.$transaction.mockImplementation((run: unknown) =>
      (run as (tx: typeof prismaMock) => Promise<never>)(prismaMock),
    )
  })

  it('turns off what a free new owner does not get, but not Guided Mode', async () => {
    prismaMock.boardSettings.update.mockResolvedValue({
      retroSessionId: 'board-1',
    } as never)

    await expect(
      transferBoardOwnership('settings-1', 'admin', 'owner'),
    ).resolves.toMatchObject({ success: true })

    expect(prismaMock.boardSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          ownerId: 'admin',
          cardGroupingEnabled: false,
          aiCardGroupNamingEnabled: false,
          isAiSummaryEnabled: false,
        },
      }),
    )
  })

  it('resets to Guided Mode on', async () => {
    prismaMock.boardSettings.update.mockResolvedValue({
      isCanvas: false,
    } as never)
    prismaMock.boardSettings.findUniqueOrThrow.mockResolvedValue({
      members: [],
    } as never)

    await expect(
      resetBoardSettings('settings-1', 'owner'),
    ).resolves.toHaveProperty('settings')

    expect(prismaMock.boardSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isGuidedModeEnabled: true }),
      }),
    )
  })
})
