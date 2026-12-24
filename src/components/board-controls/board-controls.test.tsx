import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { BoardControls } from './board-controls'
import { VotingState } from '@/enums'

let mockCanRunTimer: boolean
let mockVotingState: VotingState
let mockIsCanvas: boolean

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardPermissions: () => ({
    user: { hasFacilitator: false },
    userPermissions: {
      'timer.restricted.canControl': mockCanRunTimer,
      'voting.restricted.canVote': true,
    },
  }),
  useBoardSettings: () => ({
    isCanvas: mockIsCanvas,
    settings: {
      timer: { enabled: true },
      music: { enabled: false },
      voting: { enabled: true },
      guidedMode: { enabled: false },
    },
  }),
}))
jest.mock('@/providers/retro-board/controls', () => ({
  isSessionLead: () => false,
  useBoardControlsActions: () => jest.fn(),
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      formatted: '05:00',
      votes: [],
      boardControls: {
        facilitatorMode: { isActive: false },
        voting: { state: mockVotingState, limit: 3 },
      },
    }),
}))
jest.mock('./facilitate', () => ({}))
jest.mock('./guided', () => ({}))
jest.mock('./music', () => ({}))
jest.mock('./timer', () => ({ TimerInputs: () => 'Timer inputs' }))
jest.mock('./voting', () => ({ Voting: () => 'Voting' }))
jest.mock('./voting/voting-progress-bar', () => ({
  VotingProgressBar: () => 'Progress',
}))

const pill = () => screen.queryByRole('button', { name: /session controls/i })

describe('components/board-controls', () => {
  beforeEach(() => {
    mockCanRunTimer = true
    mockVotingState = VotingState.IDLE
    mockIsCanvas = false
  })

  it('opens from the keyboard, named with the time left', async () => {
    render(<BoardControls />)

    await userEvent.tab()
    expect(pill()).toHaveFocus()
    expect(pill()).toHaveTextContent('05:00')
    await userEvent.keyboard('{Enter}')

    expect(screen.getByText('Timer inputs')).toBeInTheDocument()
  })

  it('stays plain text for someone with nothing to open', () => {
    mockCanRunTimer = false
    render(<BoardControls />)

    expect(screen.getByText('05:00')).toBeInTheDocument()
    expect(pill()).not.toBeInTheDocument()
  })

  it('keeps casting votes a button of its own', () => {
    mockVotingState = VotingState.OPEN
    render(<BoardControls />)

    expect(
      screen.getByRole('button', { name: 'Cast My Votes' }),
    ).toBeInTheDocument()
    expect(within(pill()!).queryByRole('button')).not.toBeInTheDocument()
  })

  it('has no voting on a canvas', () => {
    mockVotingState = VotingState.OPEN
    mockIsCanvas = true
    render(<BoardControls />)

    expect(pill()).toHaveTextContent('05:00')
    expect(
      screen.queryByRole('button', { name: 'Cast My Votes' }),
    ).not.toBeInTheDocument()
  })
})
