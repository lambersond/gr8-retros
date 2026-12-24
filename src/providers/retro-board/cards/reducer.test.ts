import {
  BoardCardsFilterOptions,
  BoardCardsInternalActionType,
  BoardCardsSortOptions,
} from './enums'
import { reducer } from './reducer'
import { createInitialState } from './utils'
import type { Board } from '@/types'

const board = { cards: [{ id: 'card-1' }], cardGroups: [] } as unknown as Board

describe('providers/retro-board/cards/reducer', () => {
  it.each([
    [
      'only what was voted for, most votes first',
      { 'card-1': ['ann'] },
      BoardCardsFilterOptions.WITH_VOTES,
      BoardCardsSortOptions.BY_VOTES,
    ],
    [
      'everything, most upvoted first, when nobody voted',
      {},
      BoardCardsFilterOptions.ALL,
      BoardCardsSortOptions.BY_UPVOTES,
    ],
  ])('closes a vote on %s', (_, votingResults, filter, sort) => {
    expect(
      reducer(createInitialState(board), {
        type: BoardCardsInternalActionType.CLOSE_VOTING_RESULTS,
        votingResults,
      }),
    ).toMatchObject({ filter, sort })
  })
})
