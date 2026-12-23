import Cookies from 'js-cookie'
import { v7 as uuidv7 } from 'uuid'
import { isAnonymousId } from './anonymous-id'
import { generateUsername } from './username-generator'
import { COOKIE_KEY_USER_ID, COOKIE_KEY_USER_NAME } from '@/constants'

/**
 * This browser's guest id, created on first use. The server ignores anything
 * else in this cookie (such as the account ids it used to hold), so those are
 * replaced. Browser only.
 */
export function getOrCreateAnonymousId(): string {
  const existing = Cookies.get(COOKIE_KEY_USER_ID)
  if (isAnonymousId(existing)) return existing

  const id = uuidv7()
  Cookies.set(COOKIE_KEY_USER_ID, id)
  return id
}

export function getOrCreateAnonymousUser() {
  const id = getOrCreateAnonymousId()
  let name = Cookies.get(COOKIE_KEY_USER_NAME)

  if (!name) {
    name = generateUsername()
    Cookies.set(COOKIE_KEY_USER_NAME, name)
  }

  return { id, name }
}
