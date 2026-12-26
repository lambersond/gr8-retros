import { cookies } from 'next/headers'
import { BoardVisitor } from './board-visitor'
import { RequestAccessScreen } from './request-access-screen'
import { RetroBoard } from './retro-board'
import { auth } from '@/auth'
import { COOKIE_KEY_USER_ID, COOKIE_KEY_USER_NAME } from '@/constants'
import { boardService } from '@/server/board'
import { guidedRetroService } from '@/server/guided-retro'
import { isAnonymousId } from '@/utils/anonymous-id'

export async function RetroBoardContainer({ id }: Readonly<{ id: string }>) {
  const [{ board, access }, session, guest, mayBeGuided] = await Promise.all([
    boardService.getBoardById(id),
    auth(),
    getGuest(),
    guidedRetroService.mayBeRunning(id),
  ])

  if (!board && !access) {
    return (
      <p className='flex flex-col w-screen justify-center items-center h-full p-3 text-4xl'>
        This board is private.
      </p>
    )
  }

  return (
    <BoardVisitor session={session} guest={guest}>
      {board ? (
        <RetroBoard board={board as any} mayBeGuided={mayBeGuided} />
      ) : (
        <RequestAccessScreen
          access={access}
          isAuthenticated={!!session?.user}
        />
      )}
    </BoardVisitor>
  )
}

// Without a cookie the browser still has to make one up.
async function getGuest() {
  const cookieStore = await cookies()
  const id = cookieStore.get(COOKIE_KEY_USER_ID)?.value
  if (!isAnonymousId(id)) return

  return { id, name: cookieStore.get(COOKIE_KEY_USER_NAME)?.value ?? '' }
}
