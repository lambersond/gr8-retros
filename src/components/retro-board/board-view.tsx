import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useNewNotes } from './hooks/use-new-notes'
import { useNoteEdits } from './hooks/use-note-edits'
import { RetroBoardColumns } from './retro-board-columns'
import { UnsavedNotesMessage } from './unsaved-notes-message'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import type { RetroCanvasProps } from './retro-canvas/types'

// In a file of its own, for the boards that need it.
const loadCanvas = () => import('./retro-canvas')
const RetroCanvas = dynamic(
  () => loadCanvas().then(canvas => canvas.RetroCanvas),
  { ssr: false },
)

/** The same cards on a canvas or in columns, whichever everyone is on. */
export function BoardView(
  canvasProps: Readonly<Omit<RetroCanvasProps, 'newNotes' | 'noteEdits'>>,
) {
  const { isCanvas, settings } = useBoardSettings()
  const mayBecomeCanvas = settings.canvas.enabled
  // Here, as they can still be on their way when everyone switches.
  const newNotes = useNewNotes()
  const noteEdits = useNoteEdits()

  // The canvas can be on screen as soon as someone switches to it.
  useEffect(() => {
    if (mayBecomeCanvas) void loadCanvas()
  }, [mayBecomeCanvas])

  // Someone else can have switched, so it is read out.
  const [shown, setShown] = useState({ isCanvas, news: '' })
  if (shown.isCanvas !== isCanvas) {
    const news = isCanvas
      ? 'Everyone is on the canvas now.'
      : 'Everyone is back on the columns.'
    setShown({ isCanvas, news })
  }

  return (
    <>
      <p role='status' className='sr-only'>
        {shown.news}
      </p>
      {isCanvas ? (
        // The footer makes room for it: see SessionWrapper.
        <div data-fills-screen className='flex min-h-0 flex-1 flex-col'>
          <RetroCanvas
            {...canvasProps}
            newNotes={newNotes}
            noteEdits={noteEdits}
          />
        </div>
      ) : (
        <>
          {(newNotes.hasFailed || noteEdits.hasFailed) && (
            <div className='px-3 pb-2'>
              <UnsavedNotesMessage
                onRetry={() => {
                  newNotes.retry()
                  noteEdits.retry()
                }}
              />
            </div>
          )}
          <RetroBoardColumns />
        </>
      )}
    </>
  )
}
