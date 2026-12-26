import { cloneDeep } from 'lodash'
import { act, render, screen } from '@test-utils'
import { MessageOrchestrator } from '../../message-orchestrator'
import { BoardView } from '../board-view'
import { BoardSettingsProvider } from '@/providers/retro-board/board-settings'
import { BoardCardsProvider } from '@/providers/retro-board/cards'
import { BoardColumnsProvider } from '@/providers/retro-board/columns'
import { boardService } from '@/server/board'
import type { Board } from '@/types'

let mockHear: (message: object) => void
jest.mock('ably/react', () => ({
  useChannel: (_: object, onMessage: typeof mockHear) => {
    mockHear = onMessage
    return { channel: { whenState: () => new Promise(() => {}) } }
  },
}))
jest.mock('@/providers/ably', () => ({
  ABLY_RECONNECTED_EVENT: 'reconnected',
  askBeforeLeaving: jest.fn(),
}))
jest.mock('next/navigation', () => ({ useRouter: () => ({}) }))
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

const boardOn = (isCanvas: boolean) =>
  ({
    id: 'board-1',
    settings: { isCanvas, isCanvasEnabled: true, members: [], columns: [] },
    cards: [],
    cardGroups: [],
  }) as unknown as Board

const hear = (type: string, payload?: object) =>
  act(async () => mockHear({ data: { type, payload } }))
const switchTo = (isCanvas: boolean) => {
  jest
    .mocked(boardService.getOpenBoardAgain)
    .mockResolvedValue({ board: boardOn(isCanvas) } as never)
  return hear('BOARD_CHANGED')
}

describe('switching everyone to the canvas and back', () => {
  it('shows what the board is on now, whatever older settings say', async () => {
    const board = boardOn(false)
    render(
      <BoardSettingsProvider settings={board.settings} boardName='Sprint 42'>
        <BoardColumnsProvider board={board}>
          <BoardCardsProvider board={board}>
            <MessageOrchestrator boardId='board-1' hasWaited={false}>
              <BoardView />
            </MessageOrchestrator>
          </BoardCardsProvider>
        </BoardColumnsProvider>
      </BoardSettingsProvider>,
    )
    expect(screen.getByText('The columns')).toBeInTheDocument()

    await switchTo(true)
    expect(await screen.findByText('The canvas')).toBeInTheDocument()

    await hear('UPDATE_BOARD_SETTINGS', { isCanvas: false })
    expect(screen.getByText('The canvas')).toBeInTheDocument()

    await switchTo(false)
    expect(await screen.findByText('The columns')).toBeInTheDocument()
  })
})
