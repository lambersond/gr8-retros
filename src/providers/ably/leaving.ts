let reasonsToAsk = 0

/**
 * Has the browser ask people if they are sure when they leave the page, until the
 * function this returns is called.
 */
export function askBeforeLeaving() {
  reasonsToAsk += 1
  return () => {
    reasonsToAsk -= 1
  }
}

/**
 * To be called before Ably is set up. It closes its connection for good when
 * the page is about to be left, but people who are asked may well stay. The
 * browser tells whoever listened first, so this can keep it from Ably.
 */
export function listenForLeaving() {
  // The same function each time, so the browser only adds it once.
  globalThis.addEventListener('beforeunload', keepFromAbly)
}

function keepFromAbly(event: BeforeUnloadEvent) {
  if (reasonsToAsk === 0) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
