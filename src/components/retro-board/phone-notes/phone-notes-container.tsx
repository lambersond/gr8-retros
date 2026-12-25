import { notFound } from 'next/navigation'
import { RequestAccessScreen } from '../request-access-screen'
import { PhoneNotes } from './phone-notes'
import { auth } from '@/auth'
import { AblyChannelProvider } from '@/providers/ably'
import { boardService } from '@/server/board'

export async function PhoneNotesContainer({ id }: Readonly<{ id: string }>) {
  const [opened, session] = await Promise.all([
    boardService.getBoardForNotes(id),
    auth(),
  ])
  if (!opened) notFound()

  const { board, access } = opened
  if (access) {
    return (
      <RequestAccessScreen access={access} isAuthenticated={!!session?.user} />
    )
  }

  return (
    <AblyChannelProvider channel={board.id}>
      <PhoneNotes board={board} />
    </AblyChannelProvider>
  )
}
