let shouldAsk = false

/** Whether the browser asks people if they are sure when they leave the page. */
export function askBeforeLeaving(ask: boolean) {
  shouldAsk = ask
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
  if (!shouldAsk) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
