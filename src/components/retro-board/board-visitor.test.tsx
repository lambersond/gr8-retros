import { SessionContext, useSession } from 'next-auth/react'
import { render, screen } from '@test-utils'
import { BoardVisitor } from './board-visitor'
import type { Session } from 'next-auth'

const drawn = jest.fn()
function Board() {
  const { data, status } = useSession()
  drawn()
  return <p>{data?.user.name ?? status}</p>
}
const board = <Board />

const sessionOf = (name: string, expires: string) =>
  ({ user: { id: name, name }, expires }) as Session

// What next-auth answers in the browser, for a page that the server drew for Ann.
const page = (data?: Session, status = data ? 'authenticated' : 'loading') => (
  <SessionContext value={{ data, status, update: jest.fn() } as never}>
    <BoardVisitor session={sessionOf('Ann', 'today')}>{board}</BoardVisitor>
  </SessionContext>
)

describe('components/retro-board/board-visitor', () => {
  it('draws the board again only for someone else', () => {
    const { rerender } = render(page())
    expect(screen.getByText('Ann')).toBeInTheDocument()

    rerender(page(sessionOf('Ann', 'tomorrow')))
    expect(drawn).toHaveBeenCalledTimes(1)

    rerender(page(undefined, 'unauthenticated'))
    expect(screen.getByText('unauthenticated')).toBeInTheDocument()
  })
})
