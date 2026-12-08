import { Trophy } from 'lucide-react'
import type { DiceLogSummaryProps } from './types'

export function DiceLogSummary({
  text,
  isWinner,
}: Readonly<DiceLogSummaryProps>) {
  return (
    <p
      role='status'
      className='mt-2 flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary'
    >
      {isWinner && <Trophy aria-hidden size={16} />}
      {text}
    </p>
  )
}
