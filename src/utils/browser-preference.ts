/**
 * Something one person picked for themselves, kept in this browser (across
 * boards and tabs) rather than in the shared board state. An empty string means
 * nothing was picked. Made to be read with useSyncExternalStore.
 */
export function createBrowserPreference(key: string) {
  const listeners = new Set<() => void>()
  // Keeps the choice for this page when storage is unavailable (private mode).
  let fallback = ''

  const read = () => {
    try {
      return localStorage.getItem(key) ?? fallback
    } catch {
      return fallback
    }
  }

  const write = (value: string) => {
    try {
      if (value) localStorage.setItem(key, value)
      else localStorage.removeItem(key)
      // Storage has it. Left over, the fallback would hide another tab's reset.
      fallback = ''
    } catch {
      fallback = value
    }
    for (const listener of listeners) listener()
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) listener()
    }
    globalThis.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      globalThis.removeEventListener('storage', onStorage)
    }
  }

  return { read, write, subscribe }
}
