import { withoutWriter } from './anonymous'

const card = { id: 'n', creatorId: 'ann', isAnonymous: true }

describe('withoutWriter', () => {
  it.each([
    ['everyone', card, undefined, false],
    ['someone else', card, 'bob', false],
    ['the writer', card, 'ann', true],
    [
      'anyone, if it has a name on it',
      { ...card, isAnonymous: false },
      'bob',
      true,
    ],
  ])('tells %s who wrote a card, or not', (_, given, viewerId, isTold) => {
    const { creatorId } = withoutWriter(given, viewerId)
    expect(creatorId === 'ann').toBe(isTold)
    // It would pass for a card without a writer, which is nobody else's.
    expect(creatorId).not.toBe('')
  })
})
