import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IAmDoneButton } from './i-am-done-button'

const mockSubmitVotes = jest.fn()
const LIMIT = 3
let mockState: {
  votes: string[]
  hasVoted: boolean
  isSubmittingVotes: boolean
  voteSubmitFailed: boolean
}

jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({ ...mockState, boardControls: { voting: { limit: LIMIT } } }),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ submitVotes: mockSubmitVotes }),
}))

const setup = (state: Partial<typeof mockState> = {}) => {
  mockState = {
    votes: [],
    hasVoted: false,
    isSubmittingVotes: false,
    voteSubmitFailed: false,
    ...state,
  }
  render(<IAmDoneButton />)
}

describe('components/i-am-done-button', () => {
  it.each([
    [0, 'Cast My Votes'],
    [1, 'Cast 1 of 3 votes'],
    [3, 'Cast 3 votes'],
    // The limit was lowered after these were picked.
    [4, 'Cast 4 votes'],
  ])('says what would be cast with %i picked', (pickCount, label) => {
    setup({ votes: Array.from({ length: pickCount }, () => 'card-1') })

    expect(screen.getByRole('button', { name: label })).toBeEnabled()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('waits while casting', () => {
    setup({ votes: ['card-1'], isSubmittingVotes: true })

    expect(screen.getByRole('button', { name: 'Casting…' })).toBeDisabled()
  })

  it('says so when casting failed, and casts again', async () => {
    setup({ votes: ['card-1'], voteSubmitFailed: true })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your votes were not recorded. Cast them again.',
    )

    await userEvent.click(
      screen.getByRole('button', { name: 'Not cast — retry' }),
    )

    expect(mockSubmitVotes).toHaveBeenCalledTimes(1)
  })

  it('is gone once the votes are recorded', () => {
    setup({ votes: ['card-1'], hasVoted: true })

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
