import { Vote } from 'lucide-react'
import type { VoteBadgeProps } from './types'

export function VoteBadge({ status, count }: Readonly<VoteBadgeProps>) {
  return (
    <div className='absolute -top-2.5 -right-2.5 flex items-center gap-1 bg-primary text-text-primary text-xs font-semibold rounded-full px-2 py-0.5 shadow'>
      {status}
      {Array.from({ length: count }, (_, index) => (
        <Vote className='size-3.5' key={index} />
      ))}
    </div>
  )
}
