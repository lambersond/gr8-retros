import { act, mockManyFetch, renderHook } from '@test-utils'
import { useNewNotes } from '../../hooks/use-new-notes'
import { useNoteEdits } from '../../hooks/use-note-edits'
import { useCanvas } from '../use-canvas'
import { useCanvasDrag } from '../use-canvas-drag'
import { useComposer } from '../use-composer'
import {
  BoardCardsMessageType,
  BoardCardsProvider,
  useBoardCards,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import * as cardGroupService from '@/server/card-group/card-group-service'
import { layoutCanvas } from '@/utils/canvas/layout'
import { findQuadrant } from '@/utils/canvas/quad-chart'
import type { CanvasNode } from '../types'
import type { Board, Card } from '@/types'
import type { Point, QuadChart } from '@/utils/canvas/types'

let mockIsAnonymous = false
let mockQuadChart: QuadChart | undefined
const mockPublish = jest.fn(async () => {})
let mockHear: (message: object) => void
jest.mock('ably/react', () => ({
  useChannel: (hear?: typeof mockHear) => {
    if (hear) mockHear = hear
    return { publish: mockPublish }
  },
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me', name: 'Ann' } }),
}))
jest.mock('@/providers/ably', () => ({
  ABLY_RECONNECTED_EVENT: 'reconnected',
  askBeforeLeaving: jest.fn(),
}))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    quadChart: mockQuadChart,
    settings: {
      dragAndDrop: { subsettings: { aiNaming: { enabled: false } } },
      canvas: { subsettings: { anonymous: { enabled: mockIsAnonymous } } },
    },
  }),
}))
jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({ columns: [{ columnType: 'NOTES' }] }),
}))
jest.mock('@/server/board', () => ({}))
jest.mock('@/utils/telemetry')
jest.mock('@/server/card-group/card-group-service', () => ({
  groupCards: jest.fn(),
  leaveCardGroup: jest.fn(),
}))

const service = jest.mocked(cardGroupService)

const card = (id: string, canvasX: number, extra = {}) => ({
  id,
  column: 'NOTES',
  content: id,
  canvasX,
  canvasY: 0,
  createdAt: new Date(2026, 0, 1),
  ...extra,
})
const board = {
  id: 'board-1',
  cards: [
    card('slow', 0),
    card('flaky', 300, { column: 'BAD', position: 4 }),
    ...['p', 'q'].map(id => card(id, 0, { cardGroupId: 'pair' })),
  ],
  cardGroups: [{ id: 'pair', label: 'Pair', canvasX: 600, canvasY: 0 }],
} as unknown as Board

const toCanvas = (event: unknown) => event as Point
const EMPTY = { x: 900, y: 500 }

// The canvas without React Flow, which only says where the pointer is.
function setUp() {
  const { result, unmount } = renderHook(
    () => {
      const newNotes = useNewNotes()
      const edits = useNoteEdits()
      const { board, save, ...canvas } = useCanvas(
        newNotes.unsaved,
        edits.edited,
      )
      const layout = layoutCanvas(board)
      const { chart } = board
      const drag = useCanvasDrag(board, layout, save, toCanvas)
      const composer = useComposer({
        layout,
        chart,
        getVisibleArea: () => ({ x: 0, y: -600, width: 1400, height: 1300 }),
        show: () => {},
        addNotes: newNotes.addNotes,
        hidesWriters: false,
      })
      const { cards } = useBoardCards()
      const dispatch = useBoardCardsDispatch()
      const hear = (card: object) =>
        dispatch({
          type: BoardCardsMessageType.ADD_CARD,
          card: card as Card,
        })
      const change = (cardId: string, content: string) =>
        dispatch({
          type: BoardCardsMessageType.UPDATE_CARD,
          cardId,
          patch: { content },
        })
      const clear = () =>
        dispatch({ type: BoardCardsMessageType.DELETE_ALL_CARDS })
      const { retry } = newNotes
      return {
        ...canvas,
        board,
        layout,
        drag,
        composer,
        cards,
        edits,
        hear,
        change,
        clear,
        retry,
      }
    },
    {
      wrapper: ({ children }) => (
        <BoardCardsProvider board={board}>{children}</BoardCardsProvider>
      ),
    },
  )
  const dropAt = async (id: string, at: Point) => {
    const node = { id, position: at } as CanvasNode
    const pointer = { x: at.x + 5, y: at.y + 5 } as never
    act(() => result.current.drag.pickUp(node))
    act(() => result.current.drag.drag(pointer, node))
    await act(() => result.current.drag.drop(pointer, node))
  }
  return { result, dropAt, unmount }
}

const lastBody = (fetchMock: jest.Mock) =>
  JSON.parse(fetchMock.mock.lastCall[1].body)

describe('the canvas', () => {
  it('groups two notes where the target was, and shows it once saved', async () => {
    const group = {
      id: 'new',
      label: 'flaky',
      canvasX: 290,
      canvasY: 0,
      cardIds: ['slow', 'flaky'],
    }
    service.groupCards.mockResolvedValue({ group } as never)
    const { result, dropAt } = setUp()
    const { flaky } = result.current.layout

    await dropAt('slow', flaky)

    const at = { x: flaky.x - 10, y: flaky.y }
    expect(service.groupCards).toHaveBeenCalledWith(
      expect.objectContaining({
        boardId: 'board-1',
        cardId: 'slow',
        targetCardId: 'flaky',
        at,
        column: 'BAD',
        position: 4,
      }),
    )
    expect(result.current.layout.new).toMatchObject(at)
    expect(result.current.drag).toMatchObject({ heldId: undefined, moved: {} })
  })

  it('leaves both notes of a pair in their places when one is dragged out', async () => {
    const restoredCards = ['p', 'q'].map(cardId => ({
      cardId,
      column: 'NOTES',
      position: 1,
    }))
    const left = { isEnded: true, restoredCards }
    service.leaveCardGroup.mockResolvedValue(left as never)
    const { result, dropAt } = setUp()
    const { q } = result.current.layout

    await dropAt('p', EMPTY)

    const places = { p: EMPTY, q: { x: q.x, y: q.y } }
    expect(service.leaveCardGroup).toHaveBeenCalledWith(
      expect.objectContaining({ cardId: 'p', fromGroupId: 'pair', places }),
    )
    expect(result.current.layout).toMatchObject(places)
    expect(result.current.layout.pair).toBeUndefined()
    // In one go: nobody sees them somewhere else first.
    expect(mockPublish).toHaveBeenLastCalledWith([
      expect.objectContaining({
        data: expect.objectContaining({ type: 'DELETE_CARD_GROUP' }),
      }),
      expect.objectContaining({
        data: expect.objectContaining({ type: 'MOVE_ITEMS' }),
      }),
    ])
  })

  it('puts a note back where it was if moving it could not be saved', async () => {
    const { result, dropAt } = setUp()

    const fetchMock = mockManyFetch([{ responseData: {} }, { status: 500 }])
    await dropAt('slow', EMPTY)
    expect(lastBody(fetchMock)).toEqual({ slow: EMPTY })
    expect(result.current.layout.slow).toMatchObject(EMPTY)
    expect(result.current.problem).toBeUndefined()

    await dropAt('slow', { x: 0, y: 300 })
    expect(result.current.layout.slow).toMatchObject(EMPTY)
    expect(result.current.problem).toBe('failed')
  })

  it('colors notes right away, and undoes it if that could not be saved', async () => {
    const { result } = setUp()
    const colorOf = (id: string) =>
      result.current.board.cards.find(card => card.id === id)?.color

    const fetchMock = mockManyFetch([{ responseData: {} }, { status: 500 }])
    await act(async () => result.current.color({ slow: 'blue', p: 'blue' }))
    expect(fetchMock.mock.lastCall?.[0]).toBe('/api/board/board-1/colors')
    expect(lastBody(fetchMock)).toEqual({ slow: 'blue', p: 'blue' })
    expect([colorOf('slow'), colorOf('p')]).toEqual(['blue', 'blue'])

    act(() => result.current.color({ slow: 'pink' }))
    expect(colorOf('slow')).toBe('pink')
    await act(async () => {})
    expect(colorOf('slow')).toBe('blue')
    expect(result.current.problem).toBe('failed')
  })

  it('deletes notes right away, and has them back if that could not be saved', async () => {
    const restored = { cardId: 'q', column: 'NOTES', position: 1 }
    const endedGroups = [{ groupId: 'pair', restoredCards: [restored] }]
    const fetchMock = mockManyFetch([
      { status: 500 },
      { responseData: { endedGroups } },
    ])
    const { result } = setUp()
    const shown = () => result.current.board.cards.map(({ id }) => id)
    const places = { q: { x: 610, y: 150 } }

    act(() => void result.current.deleteNotes(['slow', 'p'], places))
    expect(shown()).toEqual(['flaky', 'q'])
    await act(async () => {})
    expect(shown()).toEqual(['slow', 'flaky', 'p', 'q'])
    expect(result.current.problem).toBe('failed')

    await act(() => result.current.deleteNotes(['slow', 'p'], places))
    expect(fetchMock.mock.lastCall?.[0]).toBe('/api/board/board-1/notes')
    expect(lastBody(fetchMock)).toEqual({ ids: ['slow', 'p'], places })
    expect(shown()).toEqual(['flaky', 'q'])
    expect(result.current.problem).toBeUndefined()
    // The group has ended, and its last note stays where it was.
    expect(result.current.layout.pair).toBeUndefined()
    expect(result.current.layout.q).toMatchObject(places.q)
  })

  it('shows what a note says now right away, and keeps it until it is saved', async () => {
    const fetchMock = mockManyFetch([{ status: 500 }, { responseData: {} }])
    const { result } = setUp()
    const slow = () =>
      result.current.board.cards.find(({ id }) => id === 'slow')

    act(() => result.current.edits.edit('slow', 'Slow builds'))
    expect(slow()?.content).toBe('Slow builds')
    expect(slow()?.hasFailedEdit).toBeUndefined()
    await act(async () => {})
    expect(slow()).toMatchObject({
      content: 'Slow builds',
      hasFailedEdit: true,
    })
    expect(result.current.edits.hasFailed).toBe(true)

    await act(async () => result.current.edits.retry())
    expect(fetchMock.mock.lastCall?.[0]).toBe('/api/card/edit')
    expect(lastBody(fetchMock)).toEqual({
      cardId: 'slow',
      content: 'Slow builds',
    })
    expect(result.current.cards.slow.content).toBe('Slow builds')
    expect(slow()?.hasFailedEdit).toBeUndefined()
    expect(result.current.edits.hasFailed).toBe(false)
  })

  it('tries again once the connection is back, but not for a note that is gone', async () => {
    const failed = { status: 500 }
    const fetchMock = mockManyFetch([failed, failed, failed])
    const { result } = setUp()
    const reconnect = async () =>
      act(async () => void globalThis.dispatchEvent(new Event('reconnected')))

    await act(async () => result.current.edits.edit('slow', 'Slow builds'))
    await reconnect()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.current.edits.hasFailed).toBe(true)

    await act(async () => result.current.clear())
    expect(result.current.edits.hasFailed).toBe(false)
  })

  it('keeps the last of two quick changes if only that fails', async () => {
    mockManyFetch([{ responseData: {} }, { status: 500 }])
    const { result } = setUp()

    await act(async () => {
      result.current.edits.edit('slow', 'Slow builds')
      result.current.edits.edit('slow', 'Slow builds again')
    })

    expect(result.current.cards.slow.content).toBe('Slow builds')
    expect(result.current.edits.edited.slow).toMatchObject({
      content: 'Slow builds again',
      hasFailed: true,
    })
  })

  it('gives up on a change once the note says something newer', async () => {
    const fetchMock = mockManyFetch([{ status: 500 }])
    const { result, unmount } = setUp()
    await act(async () => result.current.edits.edit('slow', 'Slow builds'))

    // In the columns, for one.
    act(() => result.current.change('slow', 'Slow pipeline'))
    expect(result.current.edits.hasFailed).toBe(false)
    await act(async () => result.current.edits.retry())
    unmount()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows a new note right away, and keeps it until it is saved', async () => {
    const fetchMock = mockManyFetch([{ status: 500 }])
    const { result } = setUp()
    act(() => result.current.composer.openAt({ x: 10, y: 219 }))

    await act(async () => result.current.composer.add(['Too many meetings']))
    const shown = result.current.board.cards.at(-1)
    expect(shown).toMatchObject({
      content: 'Too many meetings',
      createdBy: 'Ann',
      at: { x: 0, y: 200 },
      unsaved: 'failed',
    })
    expect(result.current.composer.box?.x).toBe(0)
    expect(result.current.composer.box?.y).toBeGreaterThan(200)

    const [sent] = lastBody(fetchMock)
    expect(sent).toEqual({
      id: shown?.id,
      content: shown?.content,
      isAnonymous: false,
      ...shown?.at,
    })
    const responseData = [card(sent.id, 0, { ...sent, canvasY: 200 })]
    mockManyFetch([{ responseData }])
    await act(async () => result.current.retry())

    const saved = result.current.board.cards.filter(({ id }) => id === sent.id)
    expect(saved).toHaveLength(1)
    expect(saved[0].unsaved).toBeUndefined()
  })

  it('sends no note again that everyone has, as someone can have deleted it', async () => {
    mockIsAnonymous = true
    const fetchMock = mockManyFetch([{ status: 500 }])
    const { result } = setUp()
    act(() => result.current.composer.openAt({ x: 10, y: 219 }))
    await act(async () => result.current.composer.add(['Too many meetings']))
    const [{ id }] = lastBody(fetchMock)

    // It was saved: only the answer got lost.
    const payload = card(id, 0, { creatorId: 'anonymous' })
    act(() => mockHear({ data: { type: 'ADD_CARD', payload } }))
    expect(result.current.cards[id].creatorId).toBe('me')
    act(() => result.current.clear())
    await act(async () => result.current.retry())

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.current.board.cards).toEqual([])

    // It had been sent again before this browser heard of it.
    act(() => mockHear({ data: { type: 'ADD_CARD', payload } }))
    act(() => result.current.hear(payload))
    expect(result.current.cards[id].creatorId).toBe('me')
    mockIsAnonymous = false
  })

  it('goes on adding notes in the same quadrant, or else beside them all', async () => {
    mockManyFetch(Array.from({ length: 3 }, () => ({ status: 500 })))
    mockQuadChart = {
      template: 'swot',
      isOn: true,
      x: 100,
      y: 300,
      names: [],
    }
    const { result } = setUp()
    const added = () =>
      result.current.board.cards
        .filter(card => card.unsaved)
        .map(({ at }) => findQuadrant(mockQuadChart, { ...at, width: 216 }))
    const list = Array.from({ length: 25 }, (_, i) => `Note ${i}`)

    // More than fit in it.
    act(() => result.current.composer.openInQuadrant(1))
    await act(async () => result.current.composer.add(list))
    expect(new Set(added())).toEqual(new Set([1]))

    act(() => result.current.composer.open())
    await act(async () => result.current.composer.add(list))
    expect(added().slice(25)).toEqual(list.map(() => {}))

    // Where it was typed, also at the very edge of the chart.
    act(() => result.current.composer.openAt({ x: 840, y: 1700 }))
    const { x, y } = result.current.composer.box ?? {}
    await act(async () => result.current.composer.close('At the edge'))
    expect(result.current.board.cards.at(-1)?.at).toEqual({ x, y })
    expect(added().at(-1)).toBe(3)
    mockQuadChart = undefined
  })

  it('hides who wrote an anonymous note, but lets them change it', async () => {
    mockIsAnonymous = true
    const fetchMock = mockManyFetch([{ status: 500 }])
    const { result } = setUp()
    act(() => result.current.composer.openAt({ x: 10, y: 219 }))

    await act(async () => result.current.composer.add(['Too many meetings']))
    expect(result.current.board.cards.at(-1)?.createdBy).toBe('Anonymous')

    const [sent] = lastBody(fetchMock)
    expect(sent.isAnonymous).toBe(true)
    // Everyone's copy comes in before the answer to saving it.
    const everyones = card(sent.id, 0, { creatorId: 'anonymous' })
    act(() => result.current.hear(everyones))
    mockManyFetch([{ responseData: [{ ...everyones, creatorId: 'me' }] }])
    await act(async () => result.current.retry())

    expect(result.current.cards[sent.id].creatorId).toBe('me')
  })
})
