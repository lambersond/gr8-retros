import { useEffect, useState } from 'react'
import type { CanvasNews } from './types'

const SHOWN_MS = 5000

/** What just happened. It goes away by itself unless there is a button with it. */
export function useCanvasNews() {
  const [news, setNews] = useState<CanvasNews>()

  useEffect(() => {
    if (!news || news.canShowChart) return
    const timer = setTimeout(() => setNews(undefined), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [news])

  const tell = (next: Omit<CanvasNews, 'id'>) =>
    setNews(last => ({ ...next, id: (last?.id ?? 0) + 1 }))
  return { news, tell, close: () => setNews(undefined) }
}
