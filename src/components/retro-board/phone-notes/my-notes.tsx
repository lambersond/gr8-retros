import clsx from 'clsx'
import type { MyNote } from './types'

const STATUS: Record<MyNote['status'], string> = {
  sending: 'Sending…',
  failed: 'Not sent',
  sent: 'Sent',
}

export function MyNotes({ notes }: Readonly<{ notes: MyNote[] }>) {
  const sent = notes.filter(note => note.status === 'sent').length

  return (
    <section>
      <div className='flex items-baseline justify-between gap-2'>
        <h2 className='font-semibold'>Your notes</h2>
        <p role='status' className='text-sm text-text-secondary'>
          {sent} sent
        </p>
      </div>
      <ul className='mt-2 flex flex-col gap-2'>
        {notes.map(({ id, content, status }) => (
          <li
            key={id}
            className={clsx(
              'flex items-baseline justify-between gap-3 rounded-md border bg-card p-3',
              status === 'failed' ? 'border-danger' : 'border-border-light',
            )}
          >
            <span className='wrap-anywhere'>{content}</span>
            <span
              className={clsx(
                'shrink-0 text-sm',
                status === 'failed' ? 'text-danger' : 'text-text-secondary',
              )}
            >
              {STATUS[status]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
