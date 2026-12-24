import { SaveFailedMessage } from '@/components/save-failed-message'
import type { GroupingProblem } from '@/providers/retro-board/cards'

/** Says why cards couldn't be grouped, wherever that was tried. */
export function GroupingProblemMessage({
  problem,
}: Readonly<{ problem: GroupingProblem }>) {
  if (problem === 'failed') return <SaveFailedMessage />

  return (
    <p role='alert' className='text-sm text-danger'>
      Someone else just moved that. Nothing was changed.
    </p>
  )
}
