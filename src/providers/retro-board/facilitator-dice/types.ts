import type { LivePath } from '@/types/live-objects'

/**
 * Where a participant is in the current roll, as written to their own key:
 * - pending: not acknowledged yet ("not received yet")
 * - prompted: the dice picker is open ("choosing")
 * - dismissed: closed the picker; still eligible and can reopen it
 * - dnr: explicitly skipped ("did not roll")
 * - rolled: rolled a result
 */
export type ParticipantStatus =
  'pending' | 'prompted' | 'dismissed' | 'dnr' | 'rolled'

/** One participant's entry in `participants` (a plain JSON value). */
export type ParticipantEntry = {
  name: string
  image: string
  /** The round this entry belongs to; below the session's round means out. */
  round: number
  status: ParticipantStatus
  result?: number
  /** Dice-box notation of the roll, so every client animates the same die. */
  notation?: string
  color?: string
  promptedAt?: number
  resolvedAt?: number
  /** Results of earlier rounds this participant tied in. */
  history?: number[]
  /**
   * Answered once the roll had ended, as the writer saw it (no clocks are
   * compared); it never changes the winner.
   */
  late?: boolean
}

/** The shared roll, as read from the `facilitatorRollV1` LiveMap. */
export type DiceSession = {
  sessionId: string
  initiatorId: string
  startedAt: number
  /** When the current round began (the start, or the latest roll-off). */
  roundStartedAt?: number
  round: number
  endedAt?: number
  winnerId?: string
  /** The name of a winner picked by hand, who may not be a participant. */
  winnerName?: string
  /** A manager picked the facilitator by hand; nothing finalizes over it. */
  pickedByHand?: boolean
  participants: Record<string, ParticipantEntry>
}

/** The session-level fields written when a roll starts. */
export type DiceSessionFields = Omit<DiceSession, 'participants'>

export type DiceSessionSeed = {
  fields: DiceSessionFields
  participants: Record<string, ParticipantEntry>
}

export type RollCandidate = {
  clientId: string
  name: string
  image: string
}

export type RoundOutcome =
  | { kind: 'open' }
  | { kind: 'winner'; winnerId: string }
  | { kind: 'tie'; tiedIds: string[] }
  | { kind: 'no-winner' }

/**
 * A decided round the finalizer still has to write: a winner or a round
 * nobody rolled in ends the roll, a tie starts a roll-off.
 */
export type FinalizerDuty = Exclude<RoundOutcome, { kind: 'open' }>

/** The session-level writes that start a roll-off between tied participants. */
export type RollOff = {
  round: number
  roundStartedAt: number
  entries: Record<string, ParticipantEntry>
}

/** What the dice log shows for a participant. */
export type ParticipantDisplayStatus = ParticipantStatus | 'left' | 'out'

export type ParticipantRow = {
  clientId: string
  name: string
  status: ParticipantDisplayStatus
  result?: number
  color?: string
  history: number[]
  /** Resolved after the roll ended; never changes the winner. */
  isLate: boolean
  /** Pending or choosing for longer than LAGGING_AFTER_MS. */
  isLagging: boolean
  /** Milliseconds waited so far (unresolved) or taken to resolve. */
  elapsedMs?: number
}

export type RollSummary =
  | { kind: 'in-progress' }
  | { kind: 'roll-off'; names: string[] }
  | { kind: 'tie'; names: string[] }
  | { kind: 'winner'; name: string }
  | { kind: 'picked'; name: string }
  | { kind: 'no-winner'; nobodyRolled: boolean }

export type ParticipantContext = {
  presentIds: ReadonlySet<string>
  now: number
}

/** The session and round a dice picker was opened for. */
export type PickerTarget = { sessionId: string; round: number }

export type OpenPicker = PickerTarget & { openedAt: number }

/** One of my own resolving writes that Ably refused twice. */
export type UndeliveredWrite = PickerTarget & {
  /** My entry as it was when the write was made. */
  base: ParticipantEntry
  entry: ParticipantEntry
}

/**
 * A roll this client sent an end with a winner for. That winner becomes the
 * chosen facilitator once the roll shows the end, whatever the write's promise
 * did: Ably can apply a write and still reject it (the ACK was lost).
 */
export type WinnerEnd = { sessionId: string; winnerId: string; sentAt: number }

/**
 * - waiting: the roll doesn't show that end yet (it may be on its way)
 * - landed: the roll ended with that winner
 * - superseded: the roll was restarted, or a facilitator was picked by hand;
 *   nothing is left to do
 */
export type WinnerEndState = 'waiting' | 'landed' | 'superseded'

/** How a write sent with retries went, and what the write returned. */
export type WriteResult<T> =
  { delivered: true; value: T } | { delivered: false }

export type DiceSessionState = {
  session: DiceSession | undefined
  /** The LiveObjects state has synced (no session yet is then meaningful). */
  isLoaded: boolean
  /** The session was already old when this client first saw it. */
  isStale: boolean
}

export type FacilitatorDiceContextValue = DiceSessionState & {
  root: LivePath | undefined
  undelivered: UndeliveredWrite | undefined
  setUndelivered: (write: UndeliveredWrite | undefined) => void
  /** The picker this client has open, if any. */
  openPickerRef: { current: OpenPicker | undefined }
  /** Counts my own entry writes from this client; a retry yields to a later one. */
  myWriteCountRef: { current: number }
  /**
   * A roll this client is ending (End Roll, or a facilitator picked by hand),
   * so it isn't finalized while that write is on its way.
   */
  endingSessionRef: { current: string | undefined }
  /** The end with a winner this client sent last, until the roll shows it. */
  winnerEndRef: { current: WinnerEnd | undefined }
}
