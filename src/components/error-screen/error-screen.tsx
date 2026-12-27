'use client'

import { useEffect } from 'react'
import { reportIssue } from '@/utils/telemetry'
import type { ErrorScreenProps } from './types'

/** In place of a page that crashed. */
export function ErrorScreen({ error }: Readonly<ErrorScreenProps>) {
  // Without the message, which can have what someone wrote in it. React puts
  // that in the console.
  const name = error instanceof Error ? error.name : typeof error
  useEffect(() => reportIssue('page_crashed', { name }), [name])

  return (
    <div
      role='alert'
      className='flex h-full flex-col items-center justify-center gap-4 p-4 text-center text-text-primary'
    >
      <h1 className='text-2xl'>Something went wrong</h1>
      <p className='text-text-secondary'>
        Everything that was saved is still there. Reload the page to go on.
      </p>
      <button
        type='button'
        onClick={() => globalThis.location.reload()}
        className='cursor-pointer rounded-md bg-primary/85 px-4 py-2.5 font-bold hover:bg-primary'
      >
        Reload
      </button>
    </div>
  )
}
