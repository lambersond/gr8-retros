import { screen, useUser } from '@test-utils'
import { GuidedControls } from './guided-controls'
import { ModalProvider } from '@/components/modals/modal-provider'
import { GuidedPhase, VotingMode } from '@/enums'

const mockSetGuidedPhase = jest.fn()
let mockPhase: GuidedPhase

jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      boardControls: {
        guided: { isActive: true, phase: mockPhase },
        voting: { limit: 5, mode: VotingMode.MULTI },
        chosenFacilitatorId: undefined,
      },
    }),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ setGuidedPhase: mockSetGuidedPhase, endGuidedRetro: jest.fn() }),
}))

jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardPermissions: () => ({ user: { hasFacilitator: true } }),
}))

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))

jest.mock('@/components/board-controls/voting', () => ({
  WaitingOnVoters: () => 'Waiting on voters',
}))

jest.mock('@/components/board-controls/voting/use-voting-progress', () => ({
  useVotingProgress: () => ({ voted: 3, votingMembers: 3 }),
}))

// Has its own tests; it only matters in the Vote phase once everyone is in.
jest.mock('./use-guided-all-votes-in-prompt', () => ({
  useGuidedAllVotesInPrompt: () => {},
}))

// The real registry lazy-loads every modal, which drags in modules that need
// the generated Prisma enums; Next only ever uses ConfirmModal.
jest.mock('@/modals', () => ({
  MODALS: {
    ConfirmModal: jest.requireActual(
      '@/components/modals/confirm-modal/confirm-modal',
    ).ConfirmModal,
  },
}))

const setup = () => useUser(<GuidedControls />, { wrapper: ModalProvider })

describe('components/retro-board/guided-mode/guided-controls', () => {
  it.each([
    [GuidedPhase.REFLECT, 'Group', GuidedPhase.GROUP],
    [GuidedPhase.VOTE, 'Discuss', GuidedPhase.DISCUSS],
  ])(
    'labels Next from %s with the phase it moves on to, and moves there',
    async (phase, label, next) => {
      mockPhase = phase
      const { user } = setup()

      const button = screen.getByRole('button', {
        name: `Next phase: ${label}`,
      })
      expect(button).toHaveTextContent(`Next: ${label}`)

      await user.click(button)

      expect(mockSetGuidedPhase).toHaveBeenCalledWith(next)
    },
  )

  it('has no Next in the last phase', () => {
    mockPhase = GuidedPhase.DISCUSS
    setup()

    expect(
      screen.queryByRole('button', { name: /^Next phase/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'End guided session' }),
    ).toBeInTheDocument()
  })
})
