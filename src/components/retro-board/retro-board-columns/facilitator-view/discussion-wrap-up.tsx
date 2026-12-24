import { Download, LogOut } from 'lucide-react'
import { useExportReport } from '../../hooks/use-export-report'
import { PRIMARY_ACTION, SECONDARY_ACTION } from './constants'
import { LeftoverItems } from './leftover-items'
import { OpenActionItems } from './open-action-items'
import { getItems, summarizeDiscussion } from './utils'
import { useAuth } from '@/hooks/use-auth'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'
import { useBoardCards } from '@/providers/retro-board/cards'
import {
  isSessionLead,
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'
import type { DiscussionWrapUpProps } from './types'

export function DiscussionWrapUp({
  skippedIds,
  onDiscuss,
  children,
}: Readonly<DiscussionWrapUpProps>) {
  const { cards, groups } = useBoardCards()
  const { user } = useAuth()
  const { user: roleUser } = useBoardPermissions()
  const chosenFacilitatorId = useBoardControlsState(
    s => s.boardControls.chosenFacilitatorId,
  )
  const endRetro = useBoardControlsActions(a => a.endRetro)

  // Anyone can end the retro from here, so nobody is stuck once the lead has
  // left. It only stands out for the lead, as it ends it for everyone.
  const isLead = isSessionLead({
    chosenFacilitatorId,
    userId: user.id,
    hasFacilitator: roleUser.hasFacilitator,
  })
  const { canExport, exportReport } = useExportReport()
  const { heading, detail, leftovers } = summarizeDiscussion(
    getItems(cards, groups),
    cards,
    skippedIds,
  )

  return (
    <div className='flex flex-col items-center gap-4 py-8'>
      <div className='text-center'>
        <h2 className='text-lg font-semibold text-text-primary'>{heading}</h2>
        {detail && <p className='text-text-secondary'>{detail}</p>}
      </div>
      <div className='flex flex-wrap items-center justify-center gap-2'>
        {children}
        {canExport && (
          <button
            type='button'
            onClick={exportReport}
            title='Preview and download a PDF of the board'
            className={SECONDARY_ACTION}
          >
            <Download className='size-3.5' />
            Report
          </button>
        )}
        <button
          type='button'
          onClick={endRetro}
          title='Clear the votes and take everyone back to the columns'
          className={isLead ? PRIMARY_ACTION : SECONDARY_ACTION}
        >
          <LogOut className={isLead ? 'size-4' : 'size-3.5'} />
          End Retro
        </button>
      </div>
      <OpenActionItems />
      <LeftoverItems leftovers={leftovers} onDiscuss={onDiscuss} />
    </div>
  )
}
