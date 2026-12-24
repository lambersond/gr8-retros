import { useSyncExternalStore } from 'react'
import { GuidedPhase } from '@/enums'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useBoardControlsState } from '@/providers/retro-board/controls'
import { createBrowserPreference } from '@/utils/browser-preference'

// Tablets and up. The height leaves out phones on their side, which are wide
// enough but only leave a strip under the header.
const CANVAS_FITS = '(min-width: 768px) and (min-height: 500px)'
const preference = createBrowserPreference('guided-group:view')
const readPrefersColumns = () => preference.read() === 'columns'

const showCanvas = () => preference.write('')
const showColumns = () => preference.write('columns')

/**
 * How this person sees the guided Group step: the canvas unless they picked the
 * columns or their screen is too small for it. Both show the same groups.
 */
export function useGroupView() {
  const isGuided = useBoardControlsState(
    s => !!s.boardControls.guided?.isActive,
  )
  const isGroupPhase = useBoardControlsState(
    s => s.boardControls.guided?.phase === GuidedPhase.GROUP,
  )
  const fits = useMediaQuery(CANVAS_FITS)
  const prefersColumns = useSyncExternalStore(
    preference.subscribe,
    readPrefersColumns,
    () => false,
  )
  // Known from the start of the session, so it can be downloaded in Reflect.
  const wantsCanvas = isGuided && fits && !prefersColumns
  const canSwitch = isGuided && isGroupPhase && fits

  return {
    canSwitch,
    wantsCanvas,
    isCanvas: canSwitch && !prefersColumns,
    showCanvas,
    showColumns,
  }
}
