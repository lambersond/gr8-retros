import { act, render } from '@test-utils'
import { SessionStatsProvider } from './provider'
import { useSessionStats } from './use-session-stats'

let mockFacilitatorMode: { isActive: boolean; skippedIds: string[] }
const mockCard = (id: string, day: number) => ({
  id,
  content: id,
  upvotedBy: [],
  createdAt: new Date(2026, 0, day),
})
const mockBoard = {
  cards: { first: mockCard('first', 1), second: mockCard('second', 2) },
  groups: {},
}

jest.mock('@/providers/retro-board/cards', () => ({
  useBoardCards: () => mockBoard,
}))
jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({ boardControls: { facilitatorMode: mockFacilitatorMode } }),
}))
jest.mock('@/providers/viewing-members', () => ({
  useViewingMembers: () => ({ viewingMembers: {} }),
}))

let timings: ReturnType<typeof useSessionStats>['discussionTimings']
function Timings() {
  timings = useSessionStats().discussionTimings
  return <></>
}

const view = () => (
  <SessionStatsProvider boardId='board'>
    <Timings />
  </SessionStatsProvider>
)

describe('providers/retro-board/session-stats', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('times what is on screen, so a skipped card stops counting', () => {
    mockFacilitatorMode = { isActive: true, skippedIds: [] }
    const { rerender } = render(view())
    const passTime = (ms: number, skippedIds: string[]) => {
      act(() => jest.advanceTimersByTime(ms))
      mockFacilitatorMode = { isActive: true, skippedIds }
      rerender(view())
    }

    passTime(2000, ['card-first'])
    passTime(5000, ['card-first', 'card-second'])
    passTime(9000, [])

    expect(timings['card-first'].durationMs).toBe(2000)
    expect(timings['card-second'].durationMs).toBe(5000)
  })
})
