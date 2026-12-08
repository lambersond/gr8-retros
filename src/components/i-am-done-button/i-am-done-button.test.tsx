import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IAmDoneButton } from './i-am-done-button'

const mockSubmitVotes = jest.fn()
let mockState: {
  hasVoted: boolean
  isSubmittingVotes: boolean
  voteSubmitFailed: boolean
}

jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector(mockState),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ submitVotes: mockSubmitVotes }),
}))

const idle = { hasVoted: false, isSubmittingVotes: false }

describe('components/i-am-done-button', () => {
  it.each([
    ['before casting', idle, false, 'Cast My Votes'],
    ['while casting', { ...idle, isSubmittingVotes: true }, false, 'Casting…'],
    ['after a failed cast', idle, true, 'Not recorded — cast again'],
  ])('reads %s', (_, state, voteSubmitFailed, label) => {
    mockState = { ...state, voteSubmitFailed }
    render(<IAmDoneButton />)

    expect(screen.getByRole('button')).toHaveTextContent(label)
    expect(screen.getByRole('alert')).toHaveTextContent(
      voteSubmitFailed ? 'Your votes were not recorded. Cast them again.' : '',
    )
  })

  it('casts again from the failed state', async () => {
    mockState = { ...idle, voteSubmitFailed: true }
    render(<IAmDoneButton />)

    await userEvent.click(screen.getByRole('button'))

    expect(mockSubmitVotes).toHaveBeenCalledTimes(1)
  })

  it('is gone once the votes are recorded', () => {
    mockState = { ...idle, hasVoted: true, voteSubmitFailed: false }
    render(<IAmDoneButton />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
