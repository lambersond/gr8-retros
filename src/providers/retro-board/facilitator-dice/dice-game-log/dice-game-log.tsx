'use client'

import { X } from 'lucide-react'
import { DiceLogRow } from './dice-log-row'
import { DiceLogSummary } from './dice-log-summary'
import { useDiceGameLog } from './use-dice-game-log'

export function DiceGameLog() {
  const log = useDiceGameLog()
  if (!log) return

  return (
    <section
      aria-label='Facilitator roll'
      className='fixed bottom-4 right-4 z-[1100] w-72 rounded-xl border border-border-light bg-paper shadow-lg'
    >
      <header className='flex items-center justify-between gap-2 border-b border-border-light px-4 py-3'>
        <h3 className='text-lg font-semibold text-text-primary'>
          Facilitator Roll
        </h3>
        <span className='ml-auto text-xs text-text-secondary tabular-nums'>
          {log.headerNote}
        </span>
        {log.canClose && (
          <button
            type='button'
            onClick={log.close}
            aria-label='Close the facilitator roll'
            className='cursor-pointer text-text-primary/50 hover:text-text-primary'
          >
            <X aria-hidden size={18} />
          </button>
        )}
      </header>
      <div className='flex flex-col gap-2 p-4'>
        <ul className='flex flex-col gap-1'>
          {log.rows.map(row => (
            <DiceLogRow
              key={row.clientId}
              row={row}
              showTimings={log.showTimings}
              action={row.clientId === log.myId ? log.myAction : undefined}
            />
          ))}
        </ul>
        {log.summaryText && (
          <DiceLogSummary text={log.summaryText} isWinner={log.isWinner} />
        )}
        {log.showEndRoll && (
          <button
            type='button'
            onClick={log.endRoll}
            className='mt-2 rounded-xl bg-primary/85 py-2 px-4 text-center text-sm font-bold uppercase text-text-primary hover:bg-primary cursor-pointer'
          >
            End Roll
          </button>
        )}
      </div>
    </section>
  )
}
