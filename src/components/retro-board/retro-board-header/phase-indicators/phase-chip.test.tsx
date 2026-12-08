import { render, screen } from '@testing-library/react'
import { PhaseChip } from './phase-chip'

describe('components/retro-board/retro-board-header/phase-indicators/phase-chip', () => {
  it('shows a count pill that is read out as its phrase', () => {
    render(
      <PhaseChip
        label='Voting is Active'
        tooltip='Cast your votes'
        className=''
        count={{ value: 3, phrase: '3 votes per person' }}
      />,
    )

    const chip = screen.getByRole('button', {
      name: /^Voting is Active\s*\(3 votes per person\)$/,
    })
    const pill = screen.getByText('3')
    expect(chip).toContainElement(pill)
    expect(pill).toHaveAttribute('aria-hidden', 'true')
    expect(pill).toHaveClass('tabular-nums')
  })

  it('is just the label without a count', () => {
    render(<PhaseChip label='Voting is Closed' tooltip='Closed' className='' />)

    expect(screen.getByRole('button')).toHaveTextContent(/^Voting is Closed$/)
  })
})
