import dynamic from 'next/dynamic'
import { RetroBoardColumns } from './retro-board-columns'
import { useBoardSettings } from '@/providers/retro-board/board-settings'

// In a file of its own, for the boards that need it.
const RetroCanvas = dynamic(
  () => import('./retro-canvas').then(canvas => canvas.RetroCanvas),
  { ssr: false },
)

/** A canvas until it is turned into columns; columns on every other board. */
export function BoardView() {
  const { isCanvas } = useBoardSettings()
  return isCanvas ? <RetroCanvas /> : <RetroBoardColumns />
}
