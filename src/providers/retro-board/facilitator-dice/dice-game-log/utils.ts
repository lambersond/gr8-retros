import type { RollSummary } from '../types'

/** "8s", "1m 05s". */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes === 0) return `${seconds}s`
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`
}

/** The log's closing line, if the roll has one to show yet. */
export function getSummaryText(summary: RollSummary): string | undefined {
  switch (summary.kind) {
    case 'winner': {
      return `${summary.name} is the facilitator!`
    }
    case 'picked': {
      return `${summary.name} was chosen as facilitator.`
    }
    case 'tie': {
      return `Tie between ${summary.names.join(' and ')}: roll-off next`
    }
    case 'roll-off': {
      return `Roll-off: ${summary.names.join(' vs ')}`
    }
    case 'no-winner': {
      return summary.nobodyRolled
        ? 'Nobody rolled. Choose a facilitator.'
        : 'Roll ended without a winner. Choose a facilitator.'
    }
    default: {
      return
    }
  }
}
