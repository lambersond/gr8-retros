import { render, screen } from '@testing-library/react'
import { SessionContext, useSession } from 'next-auth/react'
import { RetroBoardContainer } from './retro-board-container'

const mockUseSession = useSession
const Known = ({ by }: { by: string }) => (
  <p>
    {by}: {mockUseSession().status}
  </p>
)
const mockKnown = Known

jest.mock('@/auth', () => ({
  auth: async () => ({ user: { id: 'account-1', name: 'Ann' } }),
}))
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: () => {} }),
}))
jest.mock('@/server/board', () => ({
  boardService: { getBoardById: async () => ({ board: { id: 'board-1' } }) },
}))
jest.mock('@/server/guided-retro', () => ({
  guidedRetroService: { mayBeRunning: async () => false },
}))
jest.mock('@/providers/ably', () => ({
  AblyProvider: ({ children }: React.PropsWithChildren) => (
    <>
      {mockKnown({ by: 'Connection' })}
      {children}
    </>
  ),
}))
jest.mock('./retro-board', () => ({
  RetroBoard: () => mockKnown({ by: 'Board' }),
}))
jest.mock('./request-access-screen', () => ({}))

// eslint-disable-next-line unicorn/no-null -- next-auth's own type while asking
const nobodyYet = null
const asking = {
  status: 'loading' as const,
  data: nobodyYet,
  update: async () => nobodyYet,
}

describe('retro-board/RetroBoardContainer', () => {
  // It would otherwise be sure of who this is before the browser is, and load
  // the page over and over while that can't be found out.
  it('draws the board for who the server says, but not the connection', async () => {
    const board = await RetroBoardContainer({ id: 'board-1' })
    render(<SessionContext value={asking}>{board}</SessionContext>)

    expect(screen.getByText('Board: authenticated')).toBeInTheDocument()
    expect(screen.getByText('Connection: loading')).toBeInTheDocument()
  })
})
