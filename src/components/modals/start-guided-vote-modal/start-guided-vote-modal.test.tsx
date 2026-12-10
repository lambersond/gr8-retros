import { render, screen, useUser } from '@test-utils'
import { StartGuidedVoteModal } from './start-guided-vote-modal'
import { VotingMode } from '@/enums'
import {
  MAX_VOTING_LIMIT,
  MIN_VOTING_LIMIT,
} from '@/providers/retro-board/controls/constants'

const mockCloseModal = jest.fn()

jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: mockCloseModal }),
}))

const votesPerPerson = () =>
  screen.getByRole('spinbutton', { name: 'Votes per person' })
const multiMode = () => screen.getByRole('checkbox', { name: 'Multi-mode' })

describe('components/modals/start-guided-vote-modal', () => {
  it('moves keyboard focus to Start voting when it opens', () => {
    render(
      <StartGuidedVoteModal
        limit={3}
        mode={VotingMode.MULTI}
        onConfirm={jest.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Start voting' })).toHaveFocus()
  })

  it.each([
    [4, VotingMode.MULTI, 4, true],
    [250, VotingMode.SINGLE, MAX_VOTING_LIMIT, false],
    [0, VotingMode.SINGLE, MIN_VOTING_LIMIT, false],
  ])(
    'starts from a limit of %p in %s mode as %p votes per person',
    (limit, mode, shown, isMulti) => {
      render(
        <StartGuidedVoteModal
          limit={limit}
          mode={mode}
          onConfirm={jest.fn()}
        />,
      )

      expect(votesPerPerson()).toHaveValue(shown)
      expect(multiMode()).toHaveProperty('checked', isMulti)
    },
  )

  it.each([
    [MIN_VOTING_LIMIT, 'Decrease'],
    [MAX_VOTING_LIMIT, 'Increase'],
  ])('stops at %p votes per person', (limit, step) => {
    render(
      <StartGuidedVoteModal
        limit={limit}
        mode={VotingMode.SINGLE}
        onConfirm={jest.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: step })).toBeDisabled()
  })

  it('starts voting with the votes per person and mode picked', async () => {
    const onConfirm = jest.fn()
    const { user } = useUser(
      <StartGuidedVoteModal
        limit={3}
        mode={VotingMode.MULTI}
        onConfirm={onConfirm}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Increase' }))
    await user.click(screen.getByRole('button', { name: 'Increase' }))
    await user.click(multiMode())
    await user.click(screen.getByRole('button', { name: 'Start voting' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onConfirm).toHaveBeenCalledWith({
      limit: 5,
      mode: VotingMode.SINGLE,
    })
    expect(mockCloseModal).toHaveBeenCalledWith('StartGuidedVoteModal')
  })

  it.each([
    ['Not yet', () => screen.getByRole('button', { name: 'Not yet' })],
    [
      'the close button',
      () => screen.getByTestId('modal').querySelector('.lucide-x')!,
    ],
    ['the backdrop', () => screen.getByTestId('modal__backdrop')],
  ])('closes without starting voting on %s', async (_, target) => {
    const onConfirm = jest.fn()
    const { user } = useUser(
      <StartGuidedVoteModal
        limit={3}
        mode={VotingMode.MULTI}
        onConfirm={onConfirm}
      />,
    )

    await user.click(target())

    expect(onConfirm).not.toHaveBeenCalled()
    expect(mockCloseModal).toHaveBeenCalledWith('StartGuidedVoteModal')
  })

  it('starts again from the board each time it opens', async () => {
    const { user, rerender } = useUser(
      <StartGuidedVoteModal
        limit={3}
        mode={VotingMode.MULTI}
        onConfirm={jest.fn()}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Increase' }))

    // The modal manager keeps it mounted while closed.
    rerender(
      <StartGuidedVoteModal
        open={false}
        limit={3}
        mode={VotingMode.MULTI}
        onConfirm={jest.fn()}
      />,
    )
    rerender(
      <StartGuidedVoteModal
        limit={7}
        mode={VotingMode.SINGLE}
        onConfirm={jest.fn()}
      />,
    )

    expect(votesPerPerson()).toHaveValue(7)
    expect(multiMode()).toHaveProperty('checked', false)
  })
})
