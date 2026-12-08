import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { WaitingOnVoters } from './waiting-on-voters'
import type { VotingRoster } from './types'

let mockState: { votingState: string; chosenFacilitatorId?: string }
let mockHasFacilitator: boolean
let mockRoster: VotingRoster

jest.mock('@/providers/retro-board/controls', () => ({
  isSessionLead: jest.requireActual('@/providers/retro-board/controls/utils')
    .isSessionLead,
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      boardControls: {
        voting: { state: mockState.votingState },
        chosenFacilitatorId: mockState.chosenFacilitatorId,
      },
    }),
}))

jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardPermissions: () => ({ user: { hasFacilitator: mockHasFacilitator } }),
}))

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))

jest.mock('./use-voting-roster', () => ({
  useVotingRoster: () => mockRoster,
}))

const person = (id: string, name: string) => ({ id, name })
const chip = () => screen.queryByRole('button', { name: /Waiting on/ })

describe('components/board-controls/voting/waiting-on-voters', () => {
  beforeEach(() => {
    mockState = { votingState: 'open', chosenFacilitatorId: 'me' }
    mockHasFacilitator = false
    mockRoster = {
      pending: [person('ann', 'Ann'), person('bob', 'Bob')],
      submitted: [person('me', 'Me')],
      departed: [person('cat', 'Cat')],
    }
  })

  it('lists who has not voted yet for the session lead', async () => {
    render(<WaitingOnVoters />)

    expect(chip()).toHaveAccessibleName(/^Waiting on 2\s*to vote$/)
    await userEvent.click(chip()!)

    expect(screen.getByText('Not voted yet')).toBeInTheDocument()
    expect(
      screen.getAllByRole('listitem').map(item => item.textContent),
    ).toEqual(['Ann', 'Bob'])
    expect(screen.getByText('1 left after voting')).toBeInTheDocument()
    expect(screen.queryByText('Me')).not.toBeInTheDocument()
  })

  it.each([
    [
      'to someone who is not the chosen facilitator',
      () => (mockState.chosenFacilitatorId = 'ann'),
    ],
    [
      'to a Facilitator while someone else is chosen',
      () => {
        mockState.chosenFacilitatorId = 'ann'
        mockHasFacilitator = true
      },
    ],
    [
      'to a participant while nobody is chosen',
      () => (mockState.chosenFacilitatorId = undefined),
    ],
    ['once the vote is closed', () => (mockState.votingState = 'closed')],
    ['once everyone present has voted', () => (mockRoster.pending = [])],
  ])('is not shown %s', (_, arrange) => {
    arrange()
    render(<WaitingOnVoters />)

    expect(chip()).not.toBeInTheDocument()
  })

  it('is shown to a Facilitator while nobody is chosen', () => {
    mockState.chosenFacilitatorId = undefined
    mockHasFacilitator = true
    render(<WaitingOnVoters />)

    expect(chip()).toBeInTheDocument()
  })
})
