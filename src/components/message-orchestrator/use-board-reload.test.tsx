import { act, renderHook, waitFor } from '@test-utils'
import { useBoardReload } from './use-board-reload'
import { boardService } from '@/server/board'

const mockShowCards = jest.fn()
let mockCards = {}
const mockRouter = { refresh: jest.fn(), push: jest.fn() }
const mockFetchBoards = jest.fn()
const mockFetchRequests = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}))
jest.mock('@/providers/ably', () => ({ ABLY_RECONNECTED_EVENT: 'reconnected' }))
jest.mock('@/providers/board-memberships', () => ({
  useBoardMemberships: () => ({ fetchBoards: mockFetchBoards }),
}))
jest.mock('@/providers/retro-board/board-access-requests', () => ({
  useBoardAccessRequests: () => ({ refetch: mockFetchRequests }),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  ...jest.requireActual('@/providers/retro-board/board-settings/enums'),
  useBoardSettingsDispatch: () => jest.fn(),
}))
jest.mock('@/providers/retro-board/cards', () => ({
  ...jest.requireActual('@/providers/retro-board/cards/enums'),
  useBoardCards: () => mockCards,
  useBoardCardsDispatch: () => mockShowCards,
}))
jest.mock('@/providers/retro-board/columns', () => ({
  ...jest.requireActual('@/providers/retro-board/columns/enums'),
  useBoardColumnsDispatch: () => jest.fn(),
}))
jest.mock('@/server/board', () => ({
  boardService: { getOpenBoardAgain: jest.fn() },
}))
jest.mock('@/utils/telemetry')

const getBoard = jest.mocked(boardService.getOpenBoardAgain)
const saved = (name: string) =>
  ({ board: { id: 'board-1', name, settings: { columns: [] } } }) as never

const reconnect = () =>
  act(async () => {
    globalThis.dispatchEvent(new Event('reconnected'))
  })

describe('message-orchestrator/use-board-reload', () => {
  it('reads the board again if something changed while it was loading', async () => {
    const { result } = renderHook(() => useBoardReload('board-1'))
    getBoard
      .mockImplementationOnce(async () => {
        result.current.noteMessage()
        return saved('Too old')
      })
      .mockResolvedValueOnce(saved('Latest'))

    await reconnect()

    await waitFor(() => expect(mockShowCards).toHaveBeenCalledTimes(1))
    expect(mockShowCards.mock.lastCall[0].board.name).toBe('Latest')
  })

  it('reads it again if this person changed a card while it was loading', async () => {
    const { rerender } = renderHook(() => useBoardReload('board-1'))
    let answer!: (board: never) => void
    getBoard
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)))
      .mockResolvedValueOnce(saved('Latest'))

    await reconnect()
    mockCards = {}
    rerender()
    await act(async () => answer(saved('Too old')))

    await waitFor(() => expect(mockShowCards).toHaveBeenCalledTimes(1))
    expect(mockShowCards.mock.lastCall[0].board.name).toBe('Latest')
  })

  it('goes on until nothing is missing when changes keep coming in', async () => {
    jest.useFakeTimers()
    const { result } = renderHook(() => useBoardReload('board-1'))
    for (const name of ['1', '2', '3', '4', 'Nearly there']) {
      getBoard.mockImplementationOnce(async () => {
        result.current.noteMessage()
        return saved(name)
      })
    }
    getBoard.mockResolvedValueOnce(saved('Latest'))

    await reconnect()
    await act(() => jest.runAllTimersAsync())
    jest.useRealTimers()

    const shown = mockShowCards.mock.calls.map(([{ board }]) => board.name)
    expect(shown).toEqual(['Nearly there', 'Latest'])
  })

  it('leaves it to the newest when it is asked for again meanwhile', async () => {
    renderHook(() => useBoardReload('board-1'))
    let answer!: (board: never) => void
    getBoard
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)))
      .mockResolvedValueOnce(saved('Latest'))

    await reconnect()
    await reconnect()
    await act(async () => answer(saved('Too old')))

    const shown = mockShowCards.mock.calls.map(([{ board }]) => board.name)
    expect(shown).toEqual(['Latest'])
  })

  it('tries again when it fails', async () => {
    jest.useFakeTimers()
    renderHook(() => useBoardReload('board-1'))
    getBoard
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(saved('Latest'))

    await reconnect()
    expect(mockShowCards).not.toHaveBeenCalled()
    await act(() => jest.advanceTimersByTimeAsync(1000))

    expect(mockShowCards).toHaveBeenCalledTimes(1)
    jest.useRealTimers()
  })

  it('leaves it to the server when the board is no longer theirs to open', async () => {
    renderHook(() => useBoardReload('board-1'))
    getBoard.mockResolvedValueOnce({ board: undefined } as never)

    await reconnect()

    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    expect(mockShowCards).not.toHaveBeenCalled()
  })

  it('leaves a board that was deleted, without loading its page', async () => {
    renderHook(() => useBoardReload('board-1'))
    getBoard.mockResolvedValueOnce(undefined as never)

    await reconnect()

    expect(mockRouter.push).toHaveBeenCalledWith('/')
    expect(mockFetchBoards).toHaveBeenCalledWith(true)
    expect(mockRouter.refresh).not.toHaveBeenCalled()
  })
})
