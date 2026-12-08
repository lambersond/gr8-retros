import { formatVoteCount, getVotesPerPerson } from './utils'

describe('components/retro-board/retro-board-header/phase-indicators/utils', () => {
  it.each([
    [0, '0 votes'],
    [1, '1 vote'],
    [3, '3 votes'],
  ])('formatVoteCount(%p) is %p', (count, expected) => {
    expect(formatVoteCount(count)).toBe(expected)
  })

  it.each([
    [3, 3],
    [0, 0],
    [-2, 0],
  ])('getVotesPerPerson(%p) is %p', (limit, expected) => {
    expect(getVotesPerPerson(limit)).toBe(expected)
  })
})
