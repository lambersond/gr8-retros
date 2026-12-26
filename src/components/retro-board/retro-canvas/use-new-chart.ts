import { useEffect, useRef } from 'react'
import type { CanvasNews } from './types'
import type { QuadChart } from '@/utils/canvas/types'

/**
 * Takes everyone to a chart that has just been put up, unless they are in the
 * middle of something: then they are told, and can go there when they like.
 */
export function useNewChart(
  chart: QuadChart | undefined,
  {
    isBusy,
    show,
    tell,
  }: {
    isBusy: () => boolean
    show: () => void
    tell: (news: Omit<CanvasNews, 'id'>) => void
  },
) {
  const template = chart?.template
  const lastRef = useRef(template)

  useEffect(() => {
    if (template === lastRef.current) return
    lastRef.current = template
    if (!template) return tell({ text: 'The quad chart is hidden.' })

    const canShowChart = isBusy()
    tell({ text: 'The quad chart is on.', canShowChart })
    if (!canShowChart) show()
  }, [template])
}
