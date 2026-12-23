import { reportIssue } from '@/utils/telemetry'

// The newest choice for each card whose save is still running.
const unsaved = new Map<string, boolean>()

export function isSavingDiscussed(cardId: string) {
  return unsaved.has(cardId)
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
 * back can't reach the server in the wrong order. If a save fails, the card
 * goes back to what was last saved.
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
  share: (isDiscussed: boolean) => void
}>) {
  const isAlreadySaving = unsaved.has(cardId)
  unsaved.set(cardId, isDiscussed)
  show(isDiscussed)
  // The save already running picks up the newer choice when it gets there.
  if (isAlreadySaving) return

  let saved = !isDiscussed
  let hasSaved = false
  let next = isDiscussed
  while (next !== saved) {
    if (await postDiscussed(cardId, next)) {
      saved = next
      hasSaved = true
      next = unsaved.get(cardId) ?? saved
    } else {
      reportIssue('card_discussed_save_failed')
      show(saved)
      next = saved
    }
  }

  unsaved.delete(cardId)
  if (hasSaved) share(saved)
}
