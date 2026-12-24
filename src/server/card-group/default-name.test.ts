import { nameAfterCard } from './default-name'

describe('server/card-group/default-name', () => {
  it.each([
    ['a short card', ' Slow \n builds ', 'Slow builds'],
    [
      'a long card, between words',
      'Standups run long when we go into detail on Mondays',
      'Standups run long when we go into…',
    ],
    [
      'a link, which has nowhere to cut',
      'See https://example.com/acme/pull/1234/files',
      'See https://example.com/acme/pull/1234/…',
    ],
    ['a blank card', '  ', 'Group'],
  ])('names a group after %s', (_, content, name) => {
    expect(nameAfterCard(content)).toBe(name)
  })
})
