import { screen, useUser, within } from '@test-utils'
import { PhaseTimeline } from './phase-timeline'
import { GuidedPhase } from '@/enums'

const VOTE_STEP = 2

// The current step's hint sits behind its info button.
async function readHint(user: ReturnType<typeof useUser>['user']) {
  await user.hover(screen.getByRole('button'))
  const tooltip = await screen.findByRole('tooltip')
  return tooltip.textContent
}

describe('components/retro-board/guided-mode/phase-timeline', () => {
  it('shows the votes per person on the Vote step while voting', async () => {
    const { user } = useUser(
      <PhaseTimeline current={GuidedPhase.VOTE} votesPerPerson={3} />,
    )

    const voteStep = screen.getAllByRole('listitem')[VOTE_STEP]
    expect(within(voteStep).getByText('3')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    expect(voteStep).toHaveTextContent('(3 votes per person)')
    expect(await readHint(user)).toMatch(/^You have 3 votes\. Vote for/)
  })

  it.each([GuidedPhase.REFLECT, GuidedPhase.GROUP, GuidedPhase.DISCUSS])(
    'leaves the votes per person out in %s',
    async phase => {
      const { user } = useUser(
        <PhaseTimeline current={phase} votesPerPerson={3} />,
      )

      expect(screen.queryByText(/votes per person/)).not.toBeInTheDocument()
      expect(await readHint(user)).not.toMatch(/You have/)
    },
  )
})
