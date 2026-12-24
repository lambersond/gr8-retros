import { render, screen } from '@testing-library/react'
import { CardVoting } from './card-voting'

let mockHasVoted: boolean

jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardPermissions: () => ({
    userPermissions: { 'voting.restricted.canVote': true },
  }),
}))
jest.mock('@/providers/retro-board/controls/selectors', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      votes: ['card-1', 'card-1', 'card-2'],
      hasVoted: mockHasVoted,
      canVote: !mockHasVoted,
    }),
  useBoardControlsActions: () => ({}),
}))

describe('components/card/card-voting', () => {
  it.each([
    ['Picked, and can be cleared, until the votes are cast', false, 'Picked'],
    ['Voted, for good, once they are', true, 'Voted'],
  ])('is %s', (_, hasVoted, status) => {
    mockHasVoted = hasVoted
    render(<CardVoting id='card-1' content='Slow deploys' />)

    expect(screen.getByText(status)).toBeInTheDocument()
    expect(
      screen.getByLabelText(`Card ${status.toLowerCase()}`),
    ).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: 'Clear' })).toHaveLength(
      hasVoted ? 0 : 1,
    )
  })
})
