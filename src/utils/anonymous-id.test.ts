import { isAnonymousId } from './anonymous-id'

describe('utils/anonymous-id', () => {
  it.each([
    ['a guest id', '019b4c1e-7a10-7c3e-8a55-0123456789ab', true],
    ['an account id', 'cmg1x8k2p0000v8l4h3b2a1z9', false],
    [
      'an id with a guest id inside',
      'x019b4c1e-7a10-7c3e-8a55-0123456789ab',
      false,
    ],
    ['the shared fallback id', 'temp-user', false],
    ['an empty cookie', '', false],
    ['no cookie', undefined, false],
  ])('%s => %s', (_, id, expected) => {
    expect(isAnonymousId(id)).toBe(expected)
  })
})
