import { Suspense } from 'react'
import { CircularLoader } from '@/components/common'
import { PhoneNotesContainer } from '@/components/retro-board/phone-notes'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = { title: 'Add Notes' }

// Nothing here needs its own zoom, so people can enlarge the page.
export const viewport: Viewport = { maximumScale: 5 }

export default async function NotesPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params

  return (
    <Suspense fallback={<CircularLoader fullscreen />}>
      <PhoneNotesContainer id={id} />
    </Suspense>
  )
}
