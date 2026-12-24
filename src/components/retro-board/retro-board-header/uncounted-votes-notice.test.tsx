import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { UncountedVotesNotice } from './uncounted-votes-notice'

const mockClearMyVotes = jest.fn()
let mockUncountedPicks: number

jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({ uncountedPicks: mockUncountedPicks }),
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ clearMyVotes: mockClearMyVotes }),
}))

describe('components/retro-board/retro-board-header/uncounted-votes-notice', () => {
  it.each([
    [1, "Voting closed before your pick was recorded, so it wasn't counted."],
    [
      2,
      "Voting closed before your 2 picks were recorded, so they weren't counted.",
    ],
  ])('says that %i did not count, until dismissed', async (count, message) => {
    mockUncountedPicks = count
    render(<UncountedVotesNotice />)
    expect(screen.getByRole('status')).toHaveTextContent(message)

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(mockClearMyVotes).toHaveBeenCalled()
  })

  it('is silent when every pick counted', () => {
    mockUncountedPicks = 0
    render(<UncountedVotesNotice />)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
