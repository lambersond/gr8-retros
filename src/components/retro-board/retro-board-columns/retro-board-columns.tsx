'use client'

import { useGroupView } from '../hooks/use-group-view'
import { BoardColumns } from './board-columns'
import { FacilitatorView } from './facilitator-view'
import { useGroupCanvas } from './use-group-canvas'
import { useBoardControlsState } from '@/providers/retro-board/controls'

export function RetroBoardColumns() {
  const isFacilitatorMode = useBoardControlsState(
    s => s.boardControls.facilitatorMode.isActive,
  )
  const { isCanvas, wantsCanvas } = useGroupView()
  const GroupCanvas = useGroupCanvas(wantsCanvas)

  if (isFacilitatorMode) return <FacilitatorView />
  if (isCanvas && GroupCanvas) return <GroupCanvas />
  return <BoardColumns />
}
