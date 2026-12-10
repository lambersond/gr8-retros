import clsx from 'clsx'
import {
  Check,
  ChevronsRight,
  Combine,
  MessagesSquare,
  NotebookPen,
  Vote,
  type LucideIcon,
} from 'lucide-react'
import { GUIDED_PHASE_LABELS } from './constants'
import { Info } from '@/components/common'
import { CountPill } from '@/components/retro-board/count-pill'
import { formatVoteCount } from '@/components/retro-board/utils'
import { GUIDED_PHASE_ORDER, GuidedPhase } from '@/enums'

const PHASE_META: Record<GuidedPhase, { Icon: LucideIcon; hint: string }> = {
  [GuidedPhase.REFLECT]: {
    Icon: NotebookPen,
    hint: 'Add your own reflections. Everyone writes privately; other cards stay hidden until the group moves on.',
  },
  [GuidedPhase.GROUP]: {
    Icon: Combine,
    hint: 'Drag similar cards together to group related ideas.',
  },
  [GuidedPhase.VOTE]: {
    Icon: Vote,
    hint: 'Vote for the topics worth discussing, then hit the “Cast My Votes” button.',
  },
  [GuidedPhase.DISCUSS]: {
    Icon: MessagesSquare,
    hint: 'Work through the top voted topics and capture action items.',
  },
}

// `votesPerPerson` is the allowance the session lead picks on entering Vote, so
// it only shows on the Vote step while the group is voting.
export function PhaseTimeline({
  current,
  votesPerPerson,
}: Readonly<{ current: GuidedPhase; votesPerPerson: number }>) {
  const currentIndex = GUIDED_PHASE_ORDER.indexOf(current)
  const voteCount = formatVoteCount(votesPerPerson)

  return (
    <ol className='flex items-center gap-1 sm:gap-2'>
      {GUIDED_PHASE_ORDER.map((phase, i) => {
        const { Icon, hint } = PHASE_META[phase]
        const isCurrent = i === currentIndex
        const isDone = i < currentIndex
        const isVoting = isCurrent && phase === GuidedPhase.VOTE
        const currentHint = isVoting ? `You have ${voteCount}. ${hint}` : hint

        return (
          <li key={phase} className='flex items-center gap-1 sm:gap-2'>
            <div
              className={clsx(
                'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold transition-colors',
                isCurrent && 'bg-primary text-text-primary',
                isDone && 'text-success',
                !isCurrent && !isDone && 'text-text-secondary',
              )}
            >
              {isDone ? (
                <Check className='size-4' />
              ) : (
                <Icon className='size-4' />
              )}
              {/* Only the current step is named below xl, so the header's
                  second row keeps room for the lead's controls. */}
              <span
                className={clsx(
                  'hidden',
                  isCurrent ? 'md:inline' : 'xl:inline',
                )}
              >
                {GUIDED_PHASE_LABELS[phase]}
              </span>
              {isVoting && (
                <CountPill
                  value={votesPerPerson}
                  phrase={`${voteCount} per person`}
                  className='bg-paper text-text-primary'
                />
              )}
              {isCurrent && <Info info={currentHint} className='text-white' />}
            </div>
            {i < GUIDED_PHASE_ORDER.length - 1 && (
              <ChevronsRight
                aria-hidden
                className={clsx(
                  'size-4 shrink-0',
                  isDone ? 'text-success' : 'text-text-tertiary',
                )}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}
