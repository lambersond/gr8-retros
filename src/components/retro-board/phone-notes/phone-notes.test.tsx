import { act, mockManyFetch, screen, useUser } from '@test-utils'
import { PhoneNotes } from './phone-notes'
import type { NotesBoard } from './types'

let mockHear: (message: { data: unknown }) => void
const mockRefresh = jest.fn()
jest.mock('ably/react', () => ({
  useChannel: (_: unknown, hear: typeof mockHear) => {
    mockHear = hear
  },
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'Sprint 42' }))
jest.mock('@/providers/ably', () => ({
  ABLY_RECONNECTED_EVENT: 'reconnected',
  askBeforeLeaving: jest.fn(),
}))
jest.mock('@/utils/telemetry')

const CANVAS: NotesBoard = {
  id: 'Sprint 42',
  name: 'Sprint 42',
  isCanvas: true,
  isLocked: false,
}

const setUp = (board = CANVAS) => {
  const { user, rerender } = useUser(<PhoneNotes board={board} />)
  return {
    user,
    become: (change: Partial<NotesBoard>) =>
      rerender(<PhoneNotes board={{ ...board, ...change }} />),
  }
}
const field = () => screen.queryByRole('textbox', { name: 'Add a note' })
const shown = () =>
  screen.queryAllByRole('listitem').map(item => item.textContent)
const sentTo = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.map(([url, { body }]) => [
    url,
    JSON.parse(body).map((note: { content: string }) => note.content),
  ])

describe('PhoneNotes', () => {
  it('sends notes with Enter or the button, and is ready for the next', async () => {
    const fetchMock = mockManyFetch([{}, {}])
    const { user } = setUp()

    await user.type(field()!, 'Slow builds{Enter}')
    expect(field()).toHaveValue('')
    await user.type(field()!, 'Flaky tests')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(field()).toHaveFocus()
    expect(field()).toHaveValue('')
    expect(sentTo(fetchMock)).toEqual([
      ['/api/board/Sprint%2042/notes', ['Slow builds']],
      ['/api/board/Sprint%2042/notes', ['Flaky tests']],
    ])
    expect(shown()).toEqual(['Flaky testsSent', 'Slow buildsSent'])
  })

  it('sends a note for each line of a list', async () => {
    const fetchMock = mockManyFetch([{}])
    const { user } = setUp()

    await user.click(field()!)
    await user.paste('- one\n- two')
    expect(fetchMock).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')

    expect(sentTo(fetchMock)).toEqual([[expect.anything(), ['one', 'two']]])
  })

  it('keeps a note that is too long in the box', async () => {
    const fetchMock = mockManyFetch([])
    const { user } = setUp()

    await user.click(field()!)
    await user.paste('x'.repeat(256))
    await user.keyboard('{Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent('256 of 255')
    expect(field()).toHaveValue('x'.repeat(256))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says so when a note is not sent, and sends it again as the same note', async () => {
    const fetchMock = mockManyFetch([{ status: 500 }, {}])
    const { user } = setUp()

    await user.type(field()!, 'Slow builds{Enter}')
    expect(shown()).toEqual(['Slow buildsNot sent'])
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(shown()).toEqual(['Slow buildsSent'])
    const [first, second] = fetchMock.mock.calls.map(call => call[1]?.body)
    expect(second).toBe(first)
  })

  it('leads to the board once it has columns, but lets people finish', async () => {
    mockManyFetch([{}])
    const { user, become } = setUp()
    await user.type(field()!, 'Half a no')

    act(() => mockHear({ data: { type: 'ADD_CARD' } }))
    expect(mockRefresh).not.toHaveBeenCalled()
    act(() => mockHear({ data: { type: 'BOARD_CHANGED' } }))
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    become({ isCanvas: false })

    expect(screen.getByRole('link')).toHaveTextContent('Open the board')
    await user.type(field()!, 'te{Enter}')
    expect(shown()).toEqual(['Half a noteSent'])
    expect(field()).not.toBeInTheDocument()
  })

  it.each([
    ['is locked', { isLocked: true }, /canvas is locked/],
    ['has columns', { isCanvas: false }, /has columns/],
  ])('has no box when the board %s', (_, board, message) => {
    setUp({ ...CANVAS, ...board })

    expect(screen.getByRole('status')).toHaveTextContent(message)
    expect(field()).not.toBeInTheDocument()
  })
})
