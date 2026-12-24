import { act, renderHook, waitFor } from '@testing-library/react'
import { useCanvasPositions } from './use-canvas-positions'
import {
  FakeLiveObjectsServer,
  fakeCreateLiveMap,
} from '@/mocks/fake-live-objects'
import { CANVAS_POSITIONS_KEY } from '@/providers/retro-board/controls/constants'
import { reportIssue } from '@/utils/telemetry'
import type { Context, ReactNode } from 'react'

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))

// Each rendered hook is one browser: useAbly hands it its own fake client.
jest.mock('ably/react', () => {
  const { createContext, useContext } = jest.requireActual('react')
  const MockAblyContext = createContext(undefined)
  return { MockAblyContext, useAbly: () => useContext(MockAblyContext) }
})

const { MockAblyContext } = jest.requireMock('ably/react') as {
  MockAblyContext: Context<unknown>
}

const deliver = (server: FakeLiveObjectsServer) =>
  act(async () => server.flush())

async function openCanvas(client: { ably: unknown }) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MockAblyContext.Provider value={client.ably}>
      {children}
    </MockAblyContext.Provider>
  )
  const { result } = renderHook(() => useCanvasPositions('board'), { wrapper })
  await waitFor(() => expect(result.current.positions).toBeDefined())
  return result
}

async function openBoard() {
  const server = new FakeLiveObjectsServer()
  const first = server.connect()
  void first.root.set(CANVAS_POSITIONS_KEY, fakeCreateLiveMap())
  server.flush()
  return {
    server,
    ann: await openCanvas(first),
    bob: await openCanvas(server.connect()),
  }
}

describe('group-canvas/useCanvasPositions', () => {
  it('keeps both moves when two people move different items at the same time', async () => {
    const { server, ann, bob } = await openBoard()

    act(() => {
      void ann.current.moveItems({ 'card-1': { x: 10, y: 20 } })
      void bob.current.moveItems({ 'card-2': { x: 30, y: 40 } })
    })
    await deliver(server)

    const both = { 'card-1': { x: 10, y: 20 }, 'card-2': { x: 30, y: 40 } }
    expect(ann.current.positions).toEqual(both)
    expect(bob.current.positions).toEqual(both)

    const late = await openCanvas(server.connect())
    expect(late.current.positions).toEqual(both)
  })

  it('shows a move at once and holds it while others move things', async () => {
    const { server, ann, bob } = await openBoard()

    act(() => void bob.current.moveItems({ 'card-2': { x: 30, y: 40 } }))
    act(() => void ann.current.moveItems({ 'card-1': { x: 10, y: 20 } }))
    expect(ann.current.positions).toEqual({ 'card-1': { x: 10, y: 20 } })

    await act(async () => server.flushOne()) // Bob's arrives first
    expect(ann.current.positions).toEqual({
      'card-1': { x: 10, y: 20 },
      'card-2': { x: 30, y: 40 },
    })
  })

  it('ends up with the same place for everyone when two people move one item', async () => {
    const { server, ann, bob } = await openBoard()

    act(() => {
      void ann.current.moveItems({ 'card-1': { x: 1, y: 1 } })
      void bob.current.moveItems({ 'card-1': { x: 2, y: 2 } })
    })
    await deliver(server)

    expect(ann.current.positions).toEqual({ 'card-1': { x: 2, y: 2 } })
    expect(bob.current.positions).toEqual({ 'card-1': { x: 2, y: 2 } })
  })

  it('undoes and reports a move that could not be shared, until the next one', async () => {
    const { server, ann } = await openBoard()
    act(() => void ann.current.moveItems({ 'card-1': { x: 1, y: 1 } }))
    await deliver(server)

    server.failNextWrite()
    act(() => void ann.current.moveItems({ 'card-1': { x: 9, y: 9 } }))
    await deliver(server)

    expect(ann.current.positions).toEqual({ 'card-1': { x: 1, y: 1 } })
    expect(ann.current.moveFailed).toBe(true)
    expect(reportIssue).toHaveBeenCalledWith('canvas_move_failed', {
      items: 1,
      code: undefined,
    })

    act(() => void ann.current.moveItems({ 'card-1': { x: 3, y: 3 } }))
    expect(ann.current.moveFailed).toBe(false)
  })
})
