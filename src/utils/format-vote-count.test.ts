import { formatVoteCount } from './format-vote-count'

describe('utils/format-vote-count', () => {
  it.each([
    [0, '0 votes'],
    [1, '1 vote'],
    [3, '3 votes'],
  ])('formatVoteCount(%p) is %p', (count, expected) => {
    expect(formatVoteCount(count)).toBe(expected)
  })
})
