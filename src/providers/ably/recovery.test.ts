import {
  clearFreshConnectionReload,
  reloadWithFreshConnection,
} from './recovery'

describe('providers/ably/recovery', () => {
  beforeEach(() => {
    sessionStorage.clear()
    // jsdom doesn't implement navigation; it logs instead of reloading.
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('reloads only once per tab until the identity is confirmed', () => {
    expect(reloadWithFreshConnection()).toBe(true)
    expect(reloadWithFreshConnection()).toBe(false)

    clearFreshConnectionReload()

    expect(reloadWithFreshConnection()).toBe(true)
  })
})
