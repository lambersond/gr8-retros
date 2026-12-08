import { renderHook } from '@test-utils'
import { useChooseFacilitatorModal } from './use-choose-facilitator-modal'
import { ModalStateCtx } from '@/components/modals/modal-provider'
import { BoardRole } from '@/enums'
import { reportIssue } from '@/utils/telemetry'
import type { DiceSession } from '@/providers/retro-board/facilitator-dice'
import type { ModalState } from '@/types'
import type { ReactNode } from 'react'

const mockOpenModal = jest.fn()
const mockUpdateBoardControls = jest.fn()
const mockStartRoll = jest.fn()
const mockPickFacilitator = jest.fn()
const mockOpenMyPicker = jest.fn()
let mockBoardMembers: unknown[] = []
let mockIsClaimed = true
let mockSession: DiceSession | undefined

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
}))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/providers/viewing-members', () => ({
  useViewingMembers: () => ({
    viewingMembers: {
      'user-1': { name: 'Ann', image: 'ann.png', role: 'VIEWER' },
    },
  }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardMembers: () => mockBoardMembers,
  useBoardSettings: () => ({ isClaimed: mockIsClaimed }),
}))
jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsActions: () => mockUpdateBoardControls,
}))
jest.mock('@/providers/retro-board/facilitator-dice', () => ({
  ...jest.requireActual('@/providers/retro-board/facilitator-dice/utils'),
  useFacilitatorDiceActions: () => ({
    startRoll: mockStartRoll,
    pickFacilitator: mockPickFacilitator,
    openMyPicker: mockOpenMyPicker,
  }),
  useFacilitatorDiceState: () => ({ session: mockSession, isStale: false }),
}))

const withModalOpen =
  (open: boolean) =>
  ({ children }: { children: ReactNode }) => (
    <ModalStateCtx
      value={
        { ChooseFacilitatorModal: { open, props: {} } } as unknown as ModalState
      }
    >
      {children}
    </ModalStateCtx>
  )

const ann = { id: 'user-1', name: 'Ann', image: 'ann.png' }
const lastProps = () => mockOpenModal.mock.lastCall?.[1]
const runningRoll: DiceSession = {
  sessionId: 'session-1',
  initiatorId: 'user-1',
  startedAt: Date.now(),
  round: 1,
  participants: {
    me: { name: 'Me', image: 'me.png', round: 1, status: 'dismissed' },
  },
}

function openChooser() {
  const { result } = renderHook(() => useChooseFacilitatorModal(), {
    wrapper: withModalOpen(false),
  })
  result.current()
  return lastProps()
}

describe('useChooseFacilitatorModal', () => {
  beforeEach(() => {
    mockIsClaimed = true
    mockSession = undefined
    mockBoardMembers = [
      { role: BoardRole.VIEWER, user: { id: 'user-1' }, permissionMask: 0 },
    ]
  })

  it('pushes newly eligible candidates into the open modal', () => {
    const { rerender } = renderHook(() => useChooseFacilitatorModal(), {
      wrapper: withModalOpen(true),
    })
    expect(lastProps().candidates).toEqual([])

    mockBoardMembers = [
      { role: BoardRole.MEMBER, user: { id: 'user-1' }, permissionMask: 0 },
    ]
    rerender()

    expect(lastProps().candidates).toEqual([ann])
  })

  it('does not open the modal on its own while it is closed', () => {
    renderHook(() => useChooseFacilitatorModal(), {
      wrapper: withModalOpen(false),
    })

    expect(mockOpenModal).not.toHaveBeenCalled()
  })

  it('offers everyone viewing an unclaimed board', () => {
    mockIsClaimed = false

    expect(openChooser()).toMatchObject({
      candidates: [ann],
      rollDisabled: false,
    })
  })

  it('starts a roll straight away when none is running', () => {
    const props = openChooser()
    expect(props.onRollMyDie).toBeUndefined()

    props.onRoll()

    expect(mockStartRoll).toHaveBeenCalledTimes(1)
  })

  describe('while a roll is running', () => {
    beforeEach(() => {
      mockSession = runningRoll
    })

    it('asks before restarting it for everyone', () => {
      const props = openChooser()
      expect(props.rollLabel).toBe('Restart Roll')

      props.onRoll()
      expect(mockStartRoll).not.toHaveBeenCalled()
      expect(mockOpenModal).toHaveBeenLastCalledWith(
        'ConfirmModal',
        expect.objectContaining({ message: 'Restart the roll for everyone?' }),
      )

      lastProps().onConfirm()
      expect(mockStartRoll).toHaveBeenCalledTimes(1)
      expect(reportIssue).toHaveBeenCalledWith('dice_restarted')
    })

    it('lets a participant who dismissed their picker roll their die', () => {
      openChooser().onRollMyDie()

      expect(mockOpenMyPicker).toHaveBeenCalledTimes(1)
    })

    it('chooses a facilitator picked by hand and records the pick on the roll', () => {
      openChooser().onSelect('me')

      expect(mockUpdateBoardControls).toHaveBeenCalledWith({
        chosenFacilitatorId: 'me',
      })
      expect(mockPickFacilitator).toHaveBeenCalledWith('me')
    })
  })

  it.each([
    ['records it on a roll that has ended', { endedAt: 5 }, true],
    ['only chooses them when there is no roll', undefined, false],
  ])('a pick by hand %s', (_, roll, records) => {
    mockSession = roll && { ...runningRoll, ...roll }

    openChooser().onSelect('me')

    expect(mockUpdateBoardControls).toHaveBeenCalledWith({
      chosenFacilitatorId: 'me',
    })
    expect(mockPickFacilitator).toHaveBeenCalledTimes(records ? 1 : 0)
  })
})
