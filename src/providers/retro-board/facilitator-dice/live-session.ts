import { DICE_SESSION_KEY } from './constants'
import { createLiveMap } from '@/utils/live-objects'
import type {
  DiceSession,
  DiceSessionSeed,
  ParticipantEntry,
  RollOff,
  WriteResult,
} from './types'
import type { LivePath, LiveSubscription } from '@/types/live-objects'

/*
 * Reads and writes of the shared roll under the channel's LiveObjects root.
 * Each participant only writes their own key of `participants`; the session
 * fields are written when a roll starts, ends or goes to a roll-off.
 */

function isDiceSession(value: unknown): value is DiceSession {
  if (typeof value !== 'object' || value === null) return false
  const { sessionId, participants } = value as Partial<DiceSession>
  return (
    typeof sessionId === 'string' &&
    typeof participants === 'object' &&
    participants !== null
  )
}

export function readDiceSession(root: LivePath): DiceSession | undefined {
  const value = root.get(DICE_SESSION_KEY).compact()
  return isDiceSession(value) ? value : undefined
}

/** Called on any change to the roll, including it being replaced. */
export function subscribeToDiceSession(
  root: LivePath,
  listener: () => void,
): LiveSubscription {
  return root.get(DICE_SESSION_KEY).subscribe(() => listener())
}

/** Replaces the roll on one key, so simultaneous starts converge. */
export function writeNewSession(
  root: LivePath,
  { fields, participants }: DiceSessionSeed,
): Promise<void> {
  return root.set(
    DICE_SESSION_KEY,
    createLiveMap({ ...fields, participants: createLiveMap(participants) }),
  )
}

export function writeParticipant(
  root: LivePath,
  clientId: string,
  entry: ParticipantEntry,
): Promise<void> {
  return root.get(DICE_SESSION_KEY).get('participants').set(clientId, entry)
}

export function writeSessionEnd(
  root: LivePath,
  { endedAt, winnerId }: { endedAt: number; winnerId?: string },
): Promise<void> {
  return root.get(DICE_SESSION_KEY).batch(context => {
    context.set('endedAt', endedAt)
    if (winnerId) context.set('winnerId', winnerId)
  })
}

/**
 * Records a facilitator picked by hand as the roll's winner, by name as they
 * may not be a participant, and ends the roll at `endedAt` in the same write.
 */
export function writePick(
  root: LivePath,
  {
    endedAt,
    winnerId,
    winnerName,
  }: { endedAt: number; winnerId: string; winnerName?: string },
): Promise<void> {
  return root.get(DICE_SESSION_KEY).batch(context => {
    context.set('endedAt', endedAt)
    context.set('winnerId', winnerId)
    if (winnerName) context.set('winnerName', winnerName)
    else context.remove('winnerName')
    context.set('pickedByHand', true)
  })
}

/** Moves to the next round and resets the tied entries, atomically. */
export function writeRollOff(
  root: LivePath,
  { round, roundStartedAt, entries }: RollOff,
): Promise<void> {
  return root.get(DICE_SESSION_KEY).batch(context => {
    context.set('round', round)
    context.set('roundStartedAt', roundStartedAt)
    const participants = context.get('participants')
    for (const [clientId, entry] of Object.entries(entries)) {
      participants?.set(clientId, entry)
    }
  })
}

const wait = (ms: number) =>
  new Promise<void>(resolve => {
    setTimeout(resolve, ms)
  })

/**
 * Runs a write, retrying once if it fails: Ably refused it, or it threw right
 * away (a suspended or detached channel). The retry is immediate unless
 * `retryAfterMs` is given. Never rejects. Each attempt calls `write` afresh,
 * so it can re-read the roll and skip a write that no longer applies; its
 * return value is passed on.
 */
export async function writeWithRetry<T>(
  write: () => Promise<T>,
  retryAfterMs = 0,
): Promise<WriteResult<T>> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    if (attempt > 1 && retryAfterMs > 0) await wait(retryAfterMs)
    try {
      return { delivered: true, value: await write() }
    } catch {
      // Refused, or not writable right now: try once more, then give up.
    }
  }
  return { delivered: false }
}
