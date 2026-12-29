import { useRef } from 'react'

const toolbarOf = (target?: EventTarget) =>
  (target as HTMLElement | undefined)?.closest('[role="toolbar"]')

/**
 * The first click of a double click can bring up a toolbar right under the
 * pointer, or have one go away. The second is still for what was there before: a
 * note, which is what `onDoubleClick` hears of, or a button, which has done what
 * it does.
 */
export function useDoubleClicks(onDoubleClick: (noteId: string) => void) {
  const firstRef = useRef<EventTarget>(undefined)
  // `detail` is which click in a row it is.
  const isAstray = ({ detail, target }: React.MouseEvent) =>
    detail > 1 && toolbarOf(target) !== toolbarOf(firstRef.current)

  return {
    onMouseDownCapture: (event: React.MouseEvent) => {
      if (event.detail <= 1) firstRef.current = event.target
      // It would end the typing that the first one started.
      if (isAstray(event)) event.preventDefault()
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (isAstray(event)) event.stopPropagation()
    },
    onDoubleClickCapture: (event: React.MouseEvent) => {
      if (!isAstray(event)) return
      event.stopPropagation()
      const first = firstRef.current as HTMLElement
      const note = first.closest<HTMLElement>('.react-flow__node-card')
      if (note?.dataset.id) onDoubleClick(note.dataset.id)
    },
  }
}
