import { reportIssue } from '@/utils/telemetry'

type Save = {
  /** This tab's newest choice. */
  chosen: boolean
  /** What the rest of the board has, as far as this tab has heard. */
  board: boolean
}

// Cards whose save is still running.
const saves = new Map<string, Save>()

/**
 * Takes note of a change someone shared. True while this tab's own choice for
 * the card is still being saved: that one stays on screen, because it goes out
 * to everyone last.
 */
export function isAwaitingSave(cardId: string, sharedIsDiscussed: boolean) {
  const save = saves.get(cardId)
  if (!save) return false
  save.board = sharedIsDiscussed
  return true
}

async function postDiscussed(cardId: string, isDiscussed: boolean) {
  try {
    const resp = await fetch('/api/card/discussed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ cardId, isDiscussed }),
    })
    return resp.ok
  } catch {
    return false
  }
}

/**
 * Shows the change right away, then saves it and shares it with the board.
 * Saves for one card run one at a time, so marking a card and going straight
 * back can't reach the server in the wrong order. If it can't be saved or
 * shared, the card goes back to how everyone else has it.
 */
export async function saveDiscussed({
  cardId,
  isDiscussed,
  show,
  share,
}: Readonly<{
  cardId: string
  isDiscussed: boolean
  /** Updates the card in this tab only. */
  show: (isDiscussed: boolean) => void
  /** Tells everyone on the board. */
  share: (isDiscussed: boolean) => Promise<unknown>
}>) {
  show(isDiscussed)
  const running = saves.get(cardId)
  if (running) {
    // The save already running picks this up when it gets there.
    running.chosen = isDiscussed
    return
  }

  const save: Save = { chosen: isDiscussed, board: !isDiscussed }
  saves.set(cardId, save)
  let saved: boolean | undefined
  while (save.chosen !== saved) {
    const next = save.chosen
    if (await postDiscussed(cardId, next)) {
      saved = next
    } else {
      reportIssue('card_discussed_save_failed')
      show(saved ?? save.board)
      break
    }
  }
  saves.delete(cardId)
  if (saved === undefined) return

  try {
    await share(saved)
  } catch {
    reportIssue('card_discussed_share_failed')
    show(save.board)
  }
}
