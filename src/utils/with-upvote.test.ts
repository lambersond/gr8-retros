import { withUpvote } from './with-upvote'

describe('utils/with-upvote', () => {
  it.each([
    ['gives an upvote', ['ann'], true, ['ann', 'me']],
    ['gives it only once', ['ann', 'me'], true, ['ann', 'me']],
    ['takes it back', ['ann', 'me'], false, ['ann']],
    ['has nothing to take back', ['ann'], false, ['ann']],
    ['gives it when not told which', ['ann'], undefined, ['ann', 'me']],
    ['takes it back when not told which', ['ann', 'me'], undefined, ['ann']],
  ])('%s', (_, upvotedBy, isUpvoted, expected) => {
    expect(withUpvote(upvotedBy, 'me', isUpvoted)).toEqual(expected)
  })
})
