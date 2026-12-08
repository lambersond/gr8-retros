import type { ParticipantRow } from '../types'

/** A button on my own row of the log. */
export type RowAction = { label: string; onClick: () => void }

export type DiceLogRowProps = {
  row: ParticipantRow
  /** Managers see how long each person has taken, and who is lagging. */
  showTimings: boolean
  action?: RowAction
}

export type DiceLogSummaryProps = {
  text: string
  isWinner: boolean
}
