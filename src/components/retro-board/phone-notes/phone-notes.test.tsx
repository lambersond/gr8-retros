import { useId as mockUseId } from 'react'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { noop } from 'lodash'
import { renderToString } from 'react-dom/server'
import { act, mockManyFetch, screen, useUser } from '@test-utils'
import { PhoneNotes } from './phone-notes'
import { boardService } from '@/server/board'
import type { NotesBoard } from './types'

type Hear = (message: { data: unknown }) => void
const mockListeners = new Map<string, Hear>()
let mockAttached: Promise<void>
const mockChannel = { whenState: () => mockAttached }
const mockRefresh = jest.fn()
jest.mock('ably/react', () => ({
  useChannel: (hear: Hear) => {
    mockListeners.set(mockUseId(), hear)
    return { channel: mockChannel }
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
jest.mock('@/server/board', () => ({
  boardService: { getBoardForNotes: jest.fn() },
}))
jest.mock('@/utils/telemetry')

const CANVAS: NotesBoard = {
  id: 'Sprint 42',
  name: 'Sprint 42',
  isCanvas: true,
  isAnonymous: false,
  isLocked: false,
}

const loadBoard = jest.mocked(boardService.getBoardForNotes)
/** What the server says of the board from now on. */
const given = (change: Partial<NotesBoard>) =>
  loadBoard.mockResolvedValue({ board: { ...CANVAS, ...change } })
const SAVED = { responseData: [] }
const hear = (type: string, payload?: object) =>
  act(async () => {
    for (const listener of mockListeners.values()) {
      listener({ data: { type, payload } })
    }
  })

const setUp = (board = CANVAS) => useUser(<PhoneNotes board={board} />)
const field = () => screen.queryByRole('textbox', { name: 'Add a note' })
const shown = () =>
  screen.queryAllByRole('listitem').map(item => item.textContent)
const sentTo = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.map(([url, { body }]) => [
    url,
    JSON.parse(body).map((note: { content: string }) => note.content),
  ])

describe('PhoneNotes', () => {
  beforeEach(() => {
    mockListeners.clear()
    given({})
    // Not listening yet.
    mockAttached = new Promise(noop)
  })

  it('sends notes with Enter or the button, and is ready for the next', async () => {
    const fetchMock = mockManyFetch([SAVED, SAVED])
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
    const fetchMock = mockManyFetch([SAVED])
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
    const fetchMock = mockManyFetch([{ status: 500 }, SAVED])
    const { user } = setUp()

    await user.type(field()!, 'Slow builds{Enter}')
    expect(shown()).toEqual(['Slow buildsNot sent'])
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(shown()).toEqual(['Slow buildsSent'])
    const [first, second] = fetchMock.mock.calls.map(call => call[1]?.body)
    expect(second).toBe(first)
  })

  it('knows that a note was sent, also if the answer got lost', async () => {
    const fetchMock = mockManyFetch([{ status: 500 }])
    const { user } = setUp()
    await user.type(field()!, 'Slow builds{Enter}')
    const [{ id }] = JSON.parse(String(fetchMock.mock.lastCall?.[1]?.body))

    await hear('ADD_CARD', { id: 'of-someone-else' })
    expect(shown()).toEqual(['Slow buildsNot sent'])
    await hear('ADD_CARD', { id })
    expect(shown()).toEqual(['Slow buildsSent'])
  })

  it('says why when the canvas has been locked, until it no longer is', async () => {
    mockManyFetch([{ status: 403 }, SAVED])
    const { user } = setUp()
    given({ isLocked: true })

    await user.type(field()!, 'Slow builds{Enter}')

    expect(await screen.findByText(/canvas is locked/)).toBeInTheDocument()
    expect(field()).not.toBeInTheDocument()
    expect(shown()).toEqual(['Slow buildsNot sent'])

    given({ isLocked: false })
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(shown()).toEqual(['Slow buildsSent'])
    expect(field()).toBeInTheDocument()
  })

  it('leads to the board during the columns, but lets people finish', async () => {
    mockManyFetch([SAVED])
    const { user } = setUp()
    await user.type(field()!, 'Half a no')

    await hear('ADD_CARD', { id: 'of-someone-else' })
    expect(loadBoard).not.toHaveBeenCalled()
    given({ isCanvas: false })
    await hear('BOARD_CHANGED')

    expect(screen.getByRole('link')).toHaveTextContent('Open the board')
    await user.type(field()!, 'te{Enter}')
    expect(shown()).toEqual(['Half a noteSent'])
    expect(field()).not.toBeInTheDocument()
    expect(mockRefresh).not.toHaveBeenCalled()

    given({})
    await hear('BOARD_CHANGED')
    expect(field()).toBeInTheDocument()
  })

  it('goes by the last answer it asked for, whatever comes in first', async () => {
    setUp()
    const early = Promise.withResolvers<never>()
    loadBoard.mockReturnValueOnce(early.promise)
    await hear('BOARD_CHANGED')
    given({ isCanvas: false })
    await hear('BOARD_CHANGED')

    await act(async () => early.resolve({ board: CANVAS } as never))

    expect(field()).not.toBeInTheDocument()
  })

  it('says that notes are anonymous, and sends them that way', async () => {
    const fetchMock = mockManyFetch([SAVED])
    const { user } = setUp({ ...CANVAS, isAnonymous: true })
    expect(screen.getByText(/don't say who wrote them/)).toBeInTheDocument()

    await user.type(field()!, 'Slow builds{Enter}')

    const [note] = JSON.parse(fetchMock.mock.lastCall?.[1]?.body as string)
    expect(note.isAnonymous).toBe(true)
  })

  it('knows of the columns when someone comes back to an old copy', async () => {
    mockAttached = Promise.resolve()
    given({ isCanvas: false })
    setUp()

    expect(await screen.findByText(/on the columns/)).toBeInTheDocument()
    expect(field()).not.toBeInTheDocument()
  })

  it('keeps what was typed when it comes back online for only a moment', async () => {
    const { user } = setUp()
    await user.type(field()!, 'Kept')
    jest.useFakeTimers()
    given({ isCanvas: false })
    loadBoard.mockRejectedValueOnce(new Error('offline'))

    act(() => void globalThis.dispatchEvent(new Event('reconnected')))
    await act(() => jest.runAllTimersAsync())
    jest.useRealTimers()

    expect(loadBoard).toHaveBeenCalledTimes(2)
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(field()).toHaveValue('Kept')
    expect(screen.getByRole('link')).toHaveTextContent('Open the board')
  })

  it('shows another screen when the board is no longer theirs to open', async () => {
    setUp()
    loadBoard.mockResolvedValue({ access: {} } as never)
    await hear('BOARD_CHANGED')

    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })

  it('sends what was typed before the page was ready', async () => {
    const fetchMock = mockManyFetch([SAVED])
    const page = <PhoneNotes board={CANVAS} />
    const served = new DOMParser().parseFromString(
      renderToString(page),
      'text/html',
    )
    const container = document.createElement('div')
    container.append(...served.body.childNodes)
    document.body.append(container)
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    ;(field() as HTMLTextAreaElement).value = 'Early'

    render(page, { container, hydrate: true })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(sentTo(fetchMock)).toEqual([[expect.anything(), ['Early']]])
  })

  it.each([
    ['is locked', { isLocked: true }, /canvas is locked/],
    ['shows its columns', { isCanvas: false }, /on the columns/],
  ])('has no box when the board %s', (_, board, message) => {
    setUp({ ...CANVAS, ...board })

    expect(screen.getByRole('status')).toHaveTextContent(message)
    expect(field()).not.toBeInTheDocument()
  })
})
