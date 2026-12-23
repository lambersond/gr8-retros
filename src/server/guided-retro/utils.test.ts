import { getGuidedRetroStatus, getUnusedNumbers } from './utils'

describe('server/guided-retro/utils', () => {
  it.each([
    ['a paid plan', { isIncluded: true, isRestart: true }, 0, 'included'],
    ['a recent start on the board', { isRestart: true }, 0, 'restart'],
    ['some left', {}, 1, 'free'],
    ['none left', {}, 0, 'used-up'],
  ])('with %s', (_, flags, remaining, access) => {
    const status = getGuidedRetroStatus({
      isIncluded: false,
      isRestart: false,
      remaining,
      ...flags,
    })

    expect(status).toEqual({ access, remaining })
  })

  it.each([
    [[], [1, 2, 3]],
    [[1, 2], [3]],
    // Giving one back (deleting its row) frees that number again.
    [[2, 3], [1]],
    [[1, 2, 3], []],
  ])('after using %j, %j are left', (used, unused) => {
    const starts = used.map(freeNumber => ({ freeNumber }))

    expect(getUnusedNumbers(starts)).toEqual(unused)
  })
})
