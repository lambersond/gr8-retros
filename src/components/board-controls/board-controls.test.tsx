import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { BoardControls } from './board-controls'
import { VotingState } from '@/enums'

let mockCanRunTimer: boolean
let mockVotingState: VotingState
let mockIsCanvas: boolean
let mockHasFacilitator: boolean
let mockHasTimer: boolean
let mockHasCanvas: boolean
let mockQuadChart: { isOn: boolean } | undefined

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  isFacilitateSessionAvailable: () => false,
  useBoardPermissions: () => ({
    user: { hasFacilitator: mockHasFacilitator },
    userPermissions: {
      'timer.restricted.canControl': mockCanRunTimer,
      'voting.restricted.canVote': true,
    },
  }),
  useBoardSettings: () => ({
    boardTier: 'SUPPORTER',
    isCanvas: mockIsCanvas,
    quadChart: mockQuadChart,
    settings: {
      timer: { enabled: mockHasTimer },
      music: { enabled: false },
      voting: { enabled: true },
      guidedMode: { enabled: false },
      canvas: { enabled: mockHasCanvas },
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
jest.mock('@/providers/retro-board/cards', () => ({
  useBoardCards: () => ({ groups: { g: {} } }),
}))
jest.mock('./facilitate', () => ({}))
jest.mock('./guided', () => ({ isGuidedRetroAvailable: () => false }))
jest.mock('./canvas/switch-view-button', () => ({
  SwitchViewButton: () => 'Switch view',
}))
jest.mock('./canvas/turn-into-columns-dialog', () => ({
  TurnIntoColumnsDialog: () => 'The columns there would be',
}))
jest.mock('./canvas/quad-chart-dialog', () => ({
  QuadChartDialog: () => 'The charts there are',
}))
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
    mockHasFacilitator = false
    mockHasTimer = true
    mockHasCanvas = false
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

  // Only what has votes is shown after a vote, so what is new would be missing.
  it.each([
    [VotingState.IDLE, 1],
    [VotingState.OPEN, 0],
    [VotingState.CLOSED, 0],
  ])(
    'with voting %s, leads a facilitator to the canvas: %d',
    async (state, times) => {
      mockHasCanvas = true
      mockHasFacilitator = true
      mockVotingState = state
      render(<BoardControls />)

      await userEvent.click(pill()!)

      expect(screen.queryAllByText('Switch view')).toHaveLength(times)
    },
  )

  it('does not let a member switch', async () => {
    mockHasCanvas = true
    render(<BoardControls />)

    await userEvent.click(pill()!)

    expect(screen.queryByText('Switch view')).not.toBeInTheDocument()
  })

  it('leads back from a canvas when there is nothing else to control', async () => {
    mockIsCanvas = true
    mockHasFacilitator = true
    mockHasTimer = false
    render(<BoardControls />)

    await userEvent.click(pill()!)

    expect(screen.getByText('Switch view')).toBeInTheDocument()
  })

  it('makes columns of groups, in place of the controls', async () => {
    mockIsCanvas = true
    mockHasFacilitator = true
    render(<BoardControls />)

    await userEvent.click(pill()!)
    await userEvent.click(screen.getByText('Turn Groups Into Columns'))

    expect(screen.getByText(/The columns there would/)).toBeInTheDocument()
    expect(screen.queryByText('Switch view')).not.toBeInTheDocument()
  })
  it.each([
    ['chart to choose', 'Show Quad Chart', undefined, 'The charts there are'],
    [
      'columns there would be',
      'Turn Quadrants Into Columns',
      { isOn: true },
      'The columns there would be',
    ],
  ])('shows the %s until the chart changes', async (_, button, chart, text) => {
    mockIsCanvas = true
    mockHasFacilitator = true
    mockQuadChart = chart
    const { rerender } = render(<BoardControls />)

    await userEvent.click(pill()!)
    await userEvent.click(screen.getByText(button))
    expect(screen.getByText(text)).toBeInTheDocument()

    mockQuadChart = { isOn: !chart }
    rerender(<BoardControls />)
    expect(screen.queryByText(text)).not.toBeInTheDocument()
  })
})
