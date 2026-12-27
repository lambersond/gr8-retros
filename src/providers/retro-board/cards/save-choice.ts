import { reportIssue } from '@/utils/telemetry'

type Pending = {
  /** This tab's newest choice. */
  chosen: boolean
  /** What the rest of the board has, as far as this tab has heard. */
  board: boolean
}

// Choices that are still being saved.
const saving = new Map<string, Pending>()

/**
 * Takes note of a change someone shared. True while this tab's own choice about
 * the same thing is still being saved: that one stays on screen, because it goes
 * out to everyone last. Tabs from before upvotes were shared as a choice don't
 * say which it is: the opposite of what the board had.
 */
export function isAwaitingSave(key: string, shared?: boolean) {
  const pending = saving.get(key)
  if (!pending) return false
  pending.board = shared ?? !pending.board
  return true
}

/**
 * Shows a choice right away, then saves it and shares it with the board. Saves
 * for one thing run one at a time, so marking a card and going straight back
 * can't reach the server in the wrong order. If it can't be saved or shared, it
 * goes back to how everyone else has it.
 */
export async function saveChoice({
  key,
  choice,
  issue,
  show,
  save,
  share,
}: Readonly<{
  /** What the choice is about, for `isAwaitingSave`. */
  key: string
  choice: boolean
  /** What to report it as when it goes wrong. */
  issue: string
  /** Shows it in this tab only. */
  show: (choice: boolean) => void
  /** Rejects unless the server accepted it. */
  save: (choice: boolean) => Promise<unknown>
  /** Tells everyone on the board. */
  share: (choice: boolean) => Promise<unknown>
}>) {
  show(choice)
  const running = saving.get(key)
  if (running) {
    // The save already running picks this up when it gets there.
    running.chosen = choice
    return
  }

  const pending: Pending = { chosen: choice, board: !choice }
  saving.set(key, pending)
  let saved: boolean | undefined
  while (pending.chosen !== saved) {
    const next = pending.chosen
    try {
      await save(next)
      saved = next
    } catch {
      reportIssue(`${issue}_save_failed`)
      show(saved ?? pending.board)
      break
    }
  }
  saving.delete(key)
  if (saved === undefined) return

  try {
    await share(saved)
  } catch {
    reportIssue(`${issue}_share_failed`)
    show(pending.board)
  }
}
