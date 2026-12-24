import { getVotesPerPerson } from './utils'

describe('components/retro-board/utils', () => {
  it.each([
    [3, 3],
    [0, 0],
    [-2, 0],
  ])('getVotesPerPerson(%p) is %p', (limit, expected) => {
    expect(getVotesPerPerson(limit)).toBe(expected)
  })
})
