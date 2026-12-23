import Cookies from 'js-cookie'
import { isAnonymousId } from './anonymous-id'
import { getOrCreateAnonymousId } from './anonymous-user'
import { COOKIE_KEY_USER_ID } from '@/constants'

describe('utils/anonymous-user', () => {
  beforeEach(() => Cookies.remove(COOKIE_KEY_USER_ID))

  it('keeps the same guest id from one call to the next', () => {
    const id = getOrCreateAnonymousId()

    expect(isAnonymousId(id)).toBe(true)
    expect(getOrCreateAnonymousId()).toBe(id)
    expect(Cookies.get(COOKIE_KEY_USER_ID)).toBe(id)
  })

  it('replaces an account id left in the cookie by an earlier version', () => {
    Cookies.set(COOKIE_KEY_USER_ID, 'cmg1x8k2p0000v8l4h3b2a1z9')

    const id = getOrCreateAnonymousId()

    expect(isAnonymousId(id)).toBe(true)
    expect(Cookies.get(COOKIE_KEY_USER_ID)).toBe(id)
  })
})
