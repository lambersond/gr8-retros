import { useEffect, useState, type ComponentType } from 'react'
import { reportIssue } from '@/utils/telemetry'

/**
 * The canvas, once it is wanted and has been downloaded. Undefined until then,
 * and if the download fails, so people have the columns meanwhile.
 */
export function useGroupCanvas(isWanted: boolean) {
  const [Canvas, setCanvas] = useState<ComponentType>()

  useEffect(() => {
    if (!isWanted) return
    import('./group-canvas')
      .then(module => setCanvas(() => module.GroupCanvas))
      .catch(() => reportIssue('group_canvas_load_failed'))
  }, [isWanted])

  return Canvas
}
