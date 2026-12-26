import { findUniqueMatch, searchEmojis } from './emoji-data'

describe('emoji-data', () => {
  it.each([
    ['its name, ahead of others it is a keyword of', 'pizza', '🍕'],
    ['a name of more words, as in a shortcode', 'party_popper', '🎉'],
    ['a name with a capital letter', 'ok_hand', '👌'],
    ['the start of a keyword', '+1', '👍'],
  ])('finds an emoji first by %s', (_, query, char) => {
    expect(searchEmojis(query)[0].char).toBe(char)
  })

  it('only puts one in by itself when it is clear which', () => {
    expect(findUniqueMatch('Rocket')?.char).toBe('🚀')
    expect(findUniqueMatch('happy')).toBeUndefined()
  })
})
