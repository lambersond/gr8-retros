import { screen, useUser } from '@test-utils'
import { GuidedControls } from './guided-controls'
import { ModalProvider } from '@/components/modals/modal-provider'
import { GuidedPhase, VotingMode } from '@/enums'

const mockSetGuidedPhase = jest.fn()
const mockEndRetro = jest.fn()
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
    selector({ setGuidedPhase: mockSetGuidedPhase, endRetro: mockEndRetro }),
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
// the generated Prisma enums; Next only uses these two.
jest.mock('@/modals', () => ({
  MODALS: {
    ConfirmModal: jest.requireActual(
      '@/components/modals/confirm-modal/confirm-modal',
    ).ConfirmModal,
    StartGuidedVoteModal: jest.requireActual(
      '@/components/modals/start-guided-vote-modal/start-guided-vote-modal',
    ).StartGuidedVoteModal,
  },
}))

const setup = () => useUser(<GuidedControls />, { wrapper: ModalProvider })

// Presses Next from Group and waits for the (lazy) vote setup to open.
async function openVoteSetup() {
  const view = setup()
  await view.user.click(screen.getByRole('button', { name: 'Next: Vote' }))
  await screen.findByRole('dialog', { name: 'Start voting' })
  return view
}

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
        name: `Next: ${label}`,
      })
      expect(button).toHaveTextContent(`Next: ${label}`)

      await user.click(button)

      expect(mockSetGuidedPhase).toHaveBeenCalledWith(next)
    },
  )

  describe('from Group, the phase before Vote', () => {
    beforeEach(() => {
      mockPhase = GuidedPhase.GROUP
    })

    it("asks for the vote setup, starting from the board's, instead of moving on", async () => {
      await openVoteSetup()

      expect(
        screen.getByRole('spinbutton', { name: 'Votes per person' }),
      ).toHaveValue(5)
      expect(screen.getByRole('checkbox', { name: 'Multi-mode' })).toBeChecked()
      expect(mockSetGuidedPhase).not.toHaveBeenCalled()
    })

    it('moves to Vote with the votes per person and mode picked', async () => {
      const { user } = await openVoteSetup()

      await user.click(screen.getByRole('button', { name: 'Increase' }))
      await user.click(screen.getByRole('checkbox', { name: 'Multi-mode' }))
      await user.click(screen.getByRole('button', { name: 'Start voting' }))

      expect(mockSetGuidedPhase).toHaveBeenCalledTimes(1)
      expect(mockSetGuidedPhase).toHaveBeenCalledWith(GuidedPhase.VOTE, {
        limit: 6,
        mode: VotingMode.SINGLE,
      })
    })
  })

  it('has no Next in the last phase, only End, which asks first', async () => {
    mockPhase = GuidedPhase.DISCUSS
    const { user } = setup()

    expect(
      screen.queryByRole('button', { name: /^Next:/ }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'End guided session' }))
    expect(mockEndRetro).not.toHaveBeenCalled()
    await user.click(await screen.findByRole('button', { name: 'End session' }))
    expect(mockEndRetro).toHaveBeenCalledTimes(1)
  })
})
