import { useState } from 'react'
import { Columns3 } from 'lucide-react'
import { TurnIntoColumnsDialog } from './turn-into-columns-dialog'
import type { CanvasBoard } from '@/utils/canvas/types'

export function TurnIntoColumnsButton({
  board,
}: Readonly<{ board: CanvasBoard }>) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        type='button'
        onClick={() => setIsOpen(true)}
        className='flex items-center gap-1.5 rounded-md border border-border-dark px-3 py-1.5 text-sm font-semibold text-text-primary cursor-pointer hover:bg-text-primary/10'
      >
        <Columns3 aria-hidden className='size-4' />
        Turn groups into columns
      </button>
      {isOpen && (
        <TurnIntoColumnsDialog board={board} onClose={() => setIsOpen(false)} />
      )}
    </>
  )
}
