import { useId as mockUseId } from 'react'
import { cloneDeep } from 'lodash'
import { act, render, screen } from '@test-utils'
import { MessageOrchestrator } from '../../message-orchestrator'
import { BoardShareButton } from '../board-share-button'
import { BoardView } from '../board-view'
import { BoardSettingsProvider } from '@/providers/retro-board/board-settings'
import { BoardCardsProvider } from '@/providers/retro-board/cards'
import { BoardColumnsProvider } from '@/providers/retro-board/columns'
import { boardService } from '@/server/board'
import type { Board } from '@/types'

type Hear = (message: object) => void
const mockListeners = new Map<string, Hear>()
jest.mock('ably/react', () => ({
  useChannel: (onMessage: Hear) => {
    mockListeners.set(mockUseId(), onMessage)
    return { channel: { whenState: () => new Promise(() => {}) } }
  },
}))
jest.mock('@/providers/ably', () => ({
  ABLY_RECONNECTED_EVENT: 'reconnected',
  askBeforeLeaving: jest.fn(),
}))
const mockRouter = { refresh: jest.fn() }
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }))
jest.mock('@/providers/board-memberships', () => ({
  useBoardMemberships: () => ({}),
}))
jest.mock('@/providers/retro-board/board-access-requests', () => ({
  useBoardAccessRequests: () => ({ refetch: async () => {} }),
  useBoardAccessRequestsMessageHandlers: () => ({}),
}))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me', name: 'Ann' } }),
}))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: jest.fn() }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/server/board', () => ({
  boardService: { getOpenBoardAgain: jest.fn() },
}))
jest.mock('@/server/ai/generate-session-summary', () => ({}))
jest.mock('@/server/board-columns/board-columns-service', () => ({}))
jest.mock('@/server/card/card-service', () => ({}))
jest.mock('@/server/card-group/card-group-service', () => ({}))
jest.mock('@/utils/telemetry')
// The two views themselves.
jest.mock('../retro-board-columns', () => ({
  RetroBoardColumns: () => 'The columns',
}))
jest.mock('../retro-canvas', () => ({ RetroCanvas: () => 'The canvas' }))

// Every browser has it, but jsdom doesn't.
globalThis.structuredClone = cloneDeep

const boardWith = (settings: object) =>
  ({
    id: 'board-1',
    settings: { members: [], columns: [], ...settings },
    cards: [],
    cardGroups: [],
  }) as unknown as Board
const boardOn = (isCanvas: boolean) =>
  boardWith({ isCanvas, isCanvasEnabled: true })

const hear = (type: string, payload?: object) =>
  act(async () => {
    for (const listener of mockListeners.values()) {
      listener({ data: { type, payload } })
    }
  })
const save = (board: Board) =>
  jest
    .mocked(boardService.getOpenBoardAgain)
    .mockResolvedValue({ board } as never)
const switchTo = (isCanvas: boolean) => {
  save(boardOn(isCanvas))
  return hear('BOARD_CHANGED')
}
const open = (board: Board) =>
  render(
    <BoardSettingsProvider settings={board.settings} boardName='Sprint 42'>
      <BoardColumnsProvider board={board}>
        <BoardCardsProvider board={board}>
          <MessageOrchestrator boardId='board-1'>
            <BoardShareButton id='board-1' onShowPhonePanel={jest.fn()} />
            <BoardView hasPhonePanel={false} onClosePhonePanel={jest.fn()} />
          </MessageOrchestrator>
        </BoardCardsProvider>
      </BoardColumnsProvider>
    </BoardSettingsProvider>,
  )

describe('a tab that hears of a change to the board', () => {
  it('shows what the board is on now, whatever older settings say', async () => {
    open(boardOn(false))
    expect(screen.getByText('The columns')).toBeInTheDocument()

    await switchTo(true)
    expect(await screen.findByText('The canvas')).toBeInTheDocument()

    await hear('UPDATE_BOARD_SETTINGS', { isCanvas: false })
    expect(screen.getByText('The canvas')).toBeInTheDocument()

    await switchTo(false)
    expect(await screen.findByText('The columns')).toBeInTheDocument()
  })

  it('gets a new invite link with the board, as a facilitator', async () => {
    const members = [{ role: 'FACILITATOR', user: { id: 'me' } }]
    open(boardWith({ isPrivate: true, members }))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    save(boardWith({ isPrivate: true, members, invite: { token: 'secret' } }))
    await hear('CREATE_INVITATION_LINK')

    expect(await screen.findByRole('button')).toBeInTheDocument()
  })

  it('goes back to the server when it may not stay on a private board', async () => {
    jest.useFakeTimers()
    open(boardWith({ isPrivate: false }))
    jest
      .mocked(boardService.getOpenBoardAgain)
      .mockResolvedValue({ board: undefined } as never)

    await hear('UPDATE_BOARD_SETTINGS', { isPrivate: true })
    expect(mockRouter.refresh).not.toHaveBeenCalled()
    await act(() => jest.runOnlyPendingTimersAsync())
    jest.useRealTimers()

    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
  })
})
