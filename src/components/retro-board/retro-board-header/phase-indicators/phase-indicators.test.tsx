import { render, screen } from '@testing-library/react'
import { PhaseIndicators } from './phase-indicators'
import type { VoteSubmissions } from '@/providers/retro-board/controls/types'

let mockLimit: number
let mockSubmissions: VoteSubmissions

jest.mock('@/providers/retro-board/controls', () => ({
  getVoteSubmission: jest.requireActual(
    '@/providers/retro-board/controls/utils',
  ).getVoteSubmission,
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      boardControls: {
        voting: { state: 'open', limit: mockLimit },
        facilitatorMode: { isActive: false },
        chosenFacilitatorId: undefined,
      },
      voteSubmissions: mockSubmissions,
    }),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({
      toggleFacilitatorMode: jest.fn(),
      undoVoteSubmission: jest.fn(),
    }),
}))

jest.mock('@/providers/retro-board/board-settings', () => ({
  isFacilitateSessionAvailable: () => true,
  useBoardSettings: () => ({ settings: {} }),
  useBoardPermissions: () => ({ user: { hasFacilitator: false } }),
}))

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))

// Has its own tests; here it only needs to show up during the vote.
jest.mock('@/components/board-controls/voting', () => ({
  WaitingOnVoters: () => 'Waiting on voters',
}))

jest.mock('./use-chosen-facilitator-prompts', () => ({
  useChosenFacilitatorPrompts: () => {},
}))

const chip = (name: RegExp) => screen.queryByRole('button', { name })

describe('components/retro-board/retro-board-header/phase-indicators', () => {
  beforeEach(() => {
    mockLimit = 3
    mockSubmissions = {}
  })

  it.each([
    [3, '3 votes per person'],
    [1, '1 vote per person'],
    [-1, '0 votes per person'],
  ])('shows the votes each person has with a limit of %p', (limit, phrase) => {
    mockLimit = limit
    render(<PhaseIndicators />)

    expect(chip(new RegExp(`Voting is Active.*${phrase}`))).toBeInTheDocument()
    expect(screen.getByText('Waiting on voters')).toBeInTheDocument()
  })

  it('waits for the shared state to have my votes before Votes Submitted', () => {
    mockSubmissions = { ann: ['c1'] }
    render(<PhaseIndicators />)

    expect(chip(/Votes Submitted/)).not.toBeInTheDocument()
    expect(chip(/Reset My Votes/)).not.toBeInTheDocument()
  })

  it.each([
    ['an empty cast', [], '0 votes cast'],
    ['a cast', ['c1', 'c1'], '2 votes cast'],
  ])('counts the votes in Votes Submitted for %s', (_, cast, phrase) => {
    mockSubmissions = { me: cast }
    render(<PhaseIndicators />)

    expect(chip(/Votes Submitted/)).toHaveAccessibleName(new RegExp(phrase))
    expect(chip(/Reset My Votes/)).toBeInTheDocument()
  })
})
