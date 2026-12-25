import { cloneDeep, merge } from 'lodash'
import { act, render } from '@test-utils'
import { SideEffectsHandler } from './side-effects-handler'
import { GuidedPhase, VotingState } from '@/enums'
import { BoardCardsInternalActionType } from '@/providers/retro-board/cards'
import { RetroBoardControlsStateStoreContext } from '@/providers/retro-board/controls/context'
import { createStore } from '@/providers/retro-board/controls/store'
import type { RetroBoardControlsState } from '@/providers/retro-board/controls/types'

const mockDispatch = jest.fn()

jest.mock('@/components/board-controls', () => ({
  useAutoStartGuidedRetro: jest.fn(),
}))
jest.mock('@/hooks/use-auth', () => ({ useAuth: jest.fn() }))
jest.mock('./use-preload-pop-ups', () => ({ usePreloadPopUps: jest.fn() }))
jest.mock('@/providers/retro-board/cards', () => ({
  ...jest.requireActual('@/providers/retro-board/cards/enums'),
  useBoardCardsDispatch: () => mockDispatch,
}))

const controls = {
  boardControls: {
    timer: { isPlaying: false },
    voting: { state: VotingState.CLOSED, results: { a: ['x'] } },
    facilitatorMode: { isActive: false },
  },
} as unknown as RetroBoardControlsState

describe('components/side-effects-handler', () => {
  // Starting over resets the sort and the filter that people picked.
  it('starts over when the vote or the discussion moves on, not with the timer', () => {
    const store = createStore(controls)
    const change = (changes: object) => {
      mockDispatch.mockClear()
      act(() => store.setState(merge(cloneDeep(store.getState()), changes)))
    }
    render(
      <RetroBoardControlsStateStoreContext value={store}>
        <SideEffectsHandler />
      </RetroBoardControlsStateStoreContext>,
    )
    expect(mockDispatch).toHaveBeenCalledTimes(1)

    change({ boardControls: { timer: { isPlaying: true } } })
    expect(mockDispatch).not.toHaveBeenCalled()

    change({ boardControls: { voting: { results: { b: ['y'] } } } })
    expect(mockDispatch).toHaveBeenCalledWith({
      type: BoardCardsInternalActionType.CLOSE_VOTING_RESULTS,
      votingResults: { a: ['x'], b: ['y'] },
    })

    change({ boardControls: { guided: { phase: GuidedPhase.GROUP } } })
    expect(mockDispatch).toHaveBeenCalledTimes(1)

    change({ boardControls: { facilitatorMode: { isActive: true } } })
    expect(mockDispatch).toHaveBeenCalledTimes(1)

    // Everyone has to be on the same card there.
    change({ boardControls: { timer: { isPlaying: false } } })
    expect(mockDispatch).toHaveBeenCalledTimes(1)
  })
})
