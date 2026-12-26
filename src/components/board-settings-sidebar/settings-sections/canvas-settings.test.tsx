import { StickyNote } from 'lucide-react'
import { screen, useUser } from '@test-utils'
import { CanvasSettings } from './canvas-settings'
import { PaymentTier } from '@/enums'

let mockSettings: object
const mockUpdate = jest.fn()
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => mockSettings,
  useBoardSettingsActions: () => ({
    updateBoardSetting: (key: string, value: boolean) => () =>
      mockUpdate(key, value),
  }),
}))

const setUp = (boardTier: PaymentTier) => {
  mockSettings = {
    boardTier,
    settings: {
      canvas: {
        key: 'isCanvasEnabled',
        title: 'Board Canvas',
        icon: StickyNote,
        enabled: true,
        canEdit: true,
        subsettings: {
          anonymous: {
            key: 'canvasAnonymous',
            title: 'Anonymous Ideas',
            enabled: false,
            canEdit: true,
          },
        },
      },
      cardAuthoring: {
        key: 'isCardAuthoringEnabled',
        title: 'Show Card Author',
        enabled: true,
        canEdit: true,
      },
    },
  }
  return useUser(<CanvasSettings />)
}

describe('CanvasSettings', () => {
  it('can be changed from the first paid plan up', async () => {
    const { user } = setUp(PaymentTier.SUPPORTER)

    for (const name of ['Board Canvas', 'Anonymous Ideas', 'Show Card Author'])
      await user.click(screen.getByLabelText(name))

    expect(mockUpdate.mock.calls).toEqual([
      ['isCanvasEnabled', false],
      ['canvasAnonymous', true],
      ['isCardAuthoringEnabled', false],
    ])
  })

  it('is locked on a free board', () => {
    setUp(PaymentTier.FREE)

    expect(screen.queryByLabelText('Board Canvas')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Anonymous Ideas')).toBeDisabled()
  })
})
