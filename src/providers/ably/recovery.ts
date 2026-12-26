const IDENTITY_RELOAD_KEY = 'ably-identity-reload'

const storage = () =>
  globalThis.window === undefined ? undefined : globalThis.sessionStorage

/**
 * Reloads the page for a brand-new Ably connection. A connection keeps the
 * clientId it was opened with for its whole life, so one carrying the wrong
 * identity can't be fixed in place.
 *
 * Returns false (and does nothing) if this tab already reloaded for this
 * reason and the mismatch persists, so a server-side mismatch can't loop.
 */
export function reloadWithFreshConnection(): boolean {
  if (storage()?.getItem(IDENTITY_RELOAD_KEY)) return false

  storage()?.setItem(IDENTITY_RELOAD_KEY, '1')
  globalThis.location.reload()
  return true
}

/** Call once the connection's identity is confirmed correct. */
export function clearFreshConnectionReload() {
  storage()?.removeItem(IDENTITY_RELOAD_KEY)
}
