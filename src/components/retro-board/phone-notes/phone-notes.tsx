'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { UnsavedNotesMessage } from '../unsaved-notes-message'
import { MyNotes } from './my-notes'
import { NoteForm } from './note-form'
import { useMyNotes } from './use-my-notes'
import { useNotesBoard } from './use-notes-board'
import { LinkSpinner } from '@/components/link-spinner'
import { boardPath } from '@/utils/board-url'
import type { NotesBoard } from './types'

/** A page to add notes to a canvas from a phone, while it is on a big screen. */
export function PhoneNotes(props: Readonly<{ board: NotesBoard }>) {
  const { board, check } = useNotesBoard(props.board)
  const { id, name, isCanvas, isAnonymous, isLocked } = board
  const [draft, setDraft] = useState('')
  const { notes, hasFailed, send, retry } = useMyNotes(isAnonymous)

  // The canvas may have been locked, or the board closed to this person.
  useEffect(() => {
    if (hasFailed) void check()
  }, [hasFailed, check])

  // What someone is typing when everyone goes to the columns can still be sent.
  const isOpen = isCanvas ? !isLocked : draft !== ''

  return (
    <div className='min-h-0 flex-1 overflow-y-auto text-text-primary'>
      <div className='mx-auto flex max-w-lg flex-col gap-5 p-4'>
        <h1 className='text-2xl font-bold wrap-anywhere'>{name}</h1>
        {!isCanvas && (
          <p role='status'>
            Everyone is on the columns right now. Open the board to add cards
            and take part.
          </p>
        )}
        {isLocked && (
          <p role='status'>
            This canvas is locked, so no notes can be added right now.
          </p>
        )}
        {isOpen && isAnonymous && (
          <p>Your notes don&apos;t say who wrote them.</p>
        )}
        {isOpen && (
          <NoteForm
            draft={draft}
            onChange={setDraft}
            onSend={contents => {
              setDraft('')
              send(contents)
            }}
          />
        )}
        {hasFailed && (
          <UnsavedNotesMessage
            onRetry={() => {
              retry()
              // Or it would still say that the canvas is locked.
              void check()
            }}
          />
        )}
        {notes.length > 0 && <MyNotes notes={notes} />}
        <Link
          href={`${boardPath(id)}?guest=true`}
          className='self-center rounded-md px-4 py-2.5 font-semibold underline'
        >
          {isCanvas ? 'See the canvas' : 'Open the board'}
          <LinkSpinner className='absolute ml-2' />
        </Link>
      </div>
    </div>
  )
}
