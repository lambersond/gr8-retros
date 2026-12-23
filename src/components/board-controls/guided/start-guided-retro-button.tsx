import { useState } from 'react'
import { Waypoints } from 'lucide-react'
import Link from 'next/link'
import { useGuidedRetroStatus } from './use-guided-retro-status'
import { useStartGuidedRetro } from './use-start-guided-retro'
import { getStartHint } from './utils'
import { usePopover } from '@/components/common'
import { useBoardControlsState } from '@/providers/retro-board/controls'
import type { GuidedStartResult } from './types'

export function StartGuidedRetroButton() {
  const popover = usePopover()
  const start = useStartGuidedRetro()
  const status = useGuidedRetroStatus()
  const isReady = useBoardControlsState(s => s.isReady)
  const [isStarting, setIsStarting] = useState(false)
  const [result, setResult] = useState<GuidedStartResult>()

  const isUsedUp = status?.access === 'used-up' || result === 'used-up'
  const hint = getStartHint(
    isUsedUp ? { access: 'used-up', remaining: 0 } : status,
  )

  const handleClick = async () => {
    setIsStarting(true)
    const newResult = await start()
    setIsStarting(false)
    setResult(newResult)
    if (newResult === 'started') popover.setOpen(false)
  }

  return (
    <div className='w-full'>
      <button
        onClick={handleClick}
        disabled={!isReady || isUsedUp || isStarting}
        className='flex items-center gap-2 w-full text-sm font-semibold cursor-pointer rounded-md px-2 py-1.5 transition-colors hover:not-disabled:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50'
      >
        <Waypoints className='size-4' />
        Start Guided Retro
      </button>
      {hint && <p className='px-2 text-xs text-text-secondary'>{hint}</p>}
      {isUsedUp && (
        <Link
          href='/plans'
          className='px-2 text-xs text-link hover:underline font-semibold'
        >
          See plans with unlimited guided retros
        </Link>
      )}
      {result === 'failed' && (
        <p role='alert' className='px-2 text-xs text-danger'>
          It didn&apos;t start. Please try again.
        </p>
      )}
    </div>
  )
}
