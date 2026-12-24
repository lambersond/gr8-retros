import { act, renderHook } from '@test-utils'
import { useCanvasDrag } from '../use-canvas-drag'
import { useCanvasGrouping } from '../use-canvas-grouping'
import { BoardCardsProvider } from '@/providers/retro-board/cards'
import * as cardGroupService from '@/server/card-group/card-group-service'
import type { CanvasNode, Point } from '../types'
import type { Board } from '@/types'

const mockMoveItems = jest.fn()
jest.mock('../use-canvas-positions', () => ({
  useCanvasPositions: () => ({ positions: {}, moveItems: mockMoveItems }),
}))
jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: async () => {} }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/hooks/use-auth', () => ({}))
jest.mock('@/providers/ably', () => ({ ABLY_RECONNECTED_EVENT: 'reconnected' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    settings: {
      dragAndDrop: { subsettings: { aiNaming: { enabled: false } } },
    },
  }),
}))
jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({
    columns: [{ columnType: 'GOOD' }, { columnType: 'BAD' }],
  }),
}))
jest.mock('@/server/board', () => ({}))
jest.mock('@/utils/telemetry')
jest.mock('@/server/card-group/card-group-service', () => ({
  groupCards: jest.fn(),
  mergeCardGroups: jest.fn(),
}))

const service = jest.mocked(cardGroupService)

const card = (id: string, column: string, extra = {}) => ({
  id,
  column,
  content: id,
  createdAt: new Date(2026, 0, 1),
  ...extra,
})
const board = {
  id: 'board-1',
  cards: [
    card('slow', 'GOOD'),
    card('flaky', 'BAD', { position: 4 }),
    card('done', 'BAD', { isDiscussed: true }),
    ...['p', 'q'].map(id => card(id, 'GOOD', { cardGroupId: 'pair' })),
    ...['x', 'y'].map(id => card(id, 'BAD', { cardGroupId: 'other' })),
  ],
  cardGroups: [
    { id: 'pair', label: 'Pair' },
    { id: 'other', label: 'Other' },
  ],
} as unknown as Board

const toCanvas = (event: unknown) => event as Point

// The canvas without React Flow, which only says where the pointer is.
function setUp() {
  const { result } = renderHook(
    () => {
      const { board, layout, save } = useCanvasGrouping()
      return { layout, ...useCanvasDrag(board, layout, save, toCanvas) }
    },
    {
      wrapper: ({ children }) => (
        <BoardCardsProvider board={board}>{children}</BoardCardsProvider>
      ),
    },
  )
  const dropOn = async (id: string, targetId: string) => {
    const { x, y } = result.current.layout[targetId]
    const node = { id, position: { x, y } } as CanvasNode
    const pointer = { x: x + 5, y: y + 5 } as never
    act(() => result.current.pickUp(node))
    act(() => result.current.drag(pointer, node))
    expect(result.current.targetId).toBe(targetId)
    await act(() => result.current.drop(pointer, node))
  }
  return { result, dropOn }
}

describe('dropping on the group canvas', () => {
  it('groups two cards where the target was, and shows it once saved', async () => {
    const group = { id: 'new', label: 'flaky', cardIds: ['slow', 'flaky'] }
    service.groupCards.mockResolvedValue({ group } as never)
    const { result, dropOn } = setUp()
    const { flaky, done } = result.current.layout
    expect(done).toBeUndefined()

    await dropOn('slow', 'flaky')

    expect(service.groupCards).toHaveBeenCalledWith({
      boardId: 'board-1',
      cardId: 'slow',
      targetCardId: 'flaky',
      column: 'BAD',
      position: 4,
    })
    expect(mockMoveItems).toHaveBeenCalledWith({
      new: { x: flaky.x - 10, y: flaky.y },
    })
    expect(result.current.layout.new).toBeDefined()
    expect(result.current).toMatchObject({ isHolding: false, moved: {} })
  })

  it('puts the group that was dropped into the one it was dropped on', async () => {
    service.mergeCardGroups.mockRejectedValue(new Error('Offline'))
    const { dropOn } = setUp()

    await dropOn('pair', 'other')

    expect(service.mergeCardGroups).toHaveBeenCalledWith({
      boardId: 'board-1',
      sourceGroupId: 'pair',
      targetGroupId: 'other',
    })
  })
})
