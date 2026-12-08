import { LAGGING_AFTER_MS, STALE_SESSION_MS } from './constants'
import { BoardRole } from '@/enums'
import { hasMinimumRole } from '@/lib/roles'
import type {
  DiceSession,
  DiceSessionSeed,
  FinalizerDuty,
  ParticipantContext,
  ParticipantDisplayStatus,
  ParticipantEntry,
  OpenPicker,
  ParticipantRow,
  PickerTarget,
  RollCandidate,
  RollOff,
  RollSummary,
  RoundOutcome,
  UndeliveredWrite,
  WinnerEnd,
  WinnerEndState,
} from './types'
import type { ViewingMembers } from '@/providers/viewing-members'
import type { BoardMember } from '@/types'

/**
 * Who can roll for (or be chosen as) facilitator: everyone viewing the board
 * whose role is Member or above, or everyone viewing an unclaimed board.
 *
 * The role comes from the board's member list, which every client keeps live
 * from server-published membership messages. The role a client self-reports in
 * presence only changes once that client has processed its own promotion and
 * re-announced itself, so it can lag behind. It is only used as a fallback for
 * viewers who aren't board members (e.g. guests).
 */
export function getFacilitatorCandidates(
  viewingMembers: ViewingMembers,
  boardMembers: BoardMember[],
  isClaimed: boolean,
): RollCandidate[] {
  const roleByUserId = new Map(
    boardMembers.map(member => [member.user.id, member.role]),
  )

  return Object.entries(viewingMembers)
    .filter(
      ([clientId, viewer]) =>
        !isClaimed ||
        hasMinimumRole(
          BoardRole.MEMBER,
          roleByUserId.get(clientId) ?? viewer.role,
        ),
    )
    .map(([clientId, viewer]) => ({
      clientId,
      name: viewer.name,
      image: viewer.image,
    }))
}

/** Code-unit order: the same on every client, whatever its locale. */
const byId = (a: string, b: string) => Number(a > b) - Number(a < b)

/** A new roll: every candidate is pending in round 1. */
export function createSessionSeed({
  sessionId,
  initiatorId,
  now,
  candidates,
}: {
  sessionId: string
  initiatorId: string
  now: number
  candidates: RollCandidate[]
}): DiceSessionSeed {
  return {
    fields: {
      sessionId,
      initiatorId,
      startedAt: now,
      roundStartedAt: now,
      round: 1,
    },
    participants: Object.fromEntries(
      candidates.map(({ clientId, name, image }) => [
        clientId,
        { name, image, round: 1, status: 'pending' },
      ]),
    ),
  }
}

/** Rolled a result or explicitly skipped: nothing left to wait for. */
export function isResolved(entry: ParticipantEntry): boolean {
  return entry.status === 'rolled' || entry.status === 'dnr'
}

function currentRoundEntries(session: DiceSession) {
  return Object.entries(session.participants).filter(
    ([, entry]) => entry.round === session.round,
  )
}

/** The highest result(s) of the current round, ids sorted. */
function getTopRollerIds(session: DiceSession): string[] {
  const rolled = currentRoundEntries(session).filter(
    ([, entry]) => entry.status === 'rolled' && entry.result !== undefined,
  )
  const top = Math.max(...rolled.map(([, entry]) => entry.result ?? 0))
  return rolled
    .filter(([, entry]) => entry.result === top)
    .map(([clientId]) => clientId)
    .toSorted(byId)
}

/**
 * The current round is complete once every participant in it has rolled or
 * skipped (pending, choosing and dismissed participants hold it open). The
 * highest result wins; a tie at the top goes to a roll-off; a round nobody
 * rolled in has no winner.
 */
export function getRoundOutcome(session: DiceSession): RoundOutcome {
  const entries = currentRoundEntries(session)
  if (entries.some(([, entry]) => !isResolved(entry))) return { kind: 'open' }

  const topIds = getTopRollerIds(session)
  if (topIds.length === 0) return { kind: 'no-winner' }
  if (topIds.length === 1) return { kind: 'winner', winnerId: topIds[0] }
  return { kind: 'tie', tiedIds: topIds }
}

/** The single highest roller of the current round so far, if there is one. */
export function getRoundLeader(session: DiceSession): string | undefined {
  const topIds = getTopRollerIds(session)
  return topIds.length === 1 ? topIds[0] : undefined
}

/** Participants of the current round who haven't rolled or skipped. */
export function countUnresolved(session: DiceSession): number {
  return currentRoundEntries(session).filter(([, entry]) => !isResolved(entry))
    .length
}

/** Neither ended by a manager nor decided (a tie still needs its roll-off). */
export function isSessionUnfinished(session: DiceSession): boolean {
  if (session.endedAt !== undefined) return false
  const { kind } = getRoundOutcome(session)
  return kind === 'open' || kind === 'tie'
}

export function isSessionStale(session: DiceSession, now: number): boolean {
  return now - session.startedAt > STALE_SESSION_MS
}

/**
 * The one client that writes a round's outcome: the initiator while they are
 * on the board, otherwise the present participant with the lowest id. Every
 * client works this out the same way from presence.
 */
export function getFinalizerId(
  session: DiceSession,
  presentIds: ReadonlySet<string>,
): string | undefined {
  if (presentIds.has(session.initiatorId)) return session.initiatorId
  return Object.keys(session.participants)
    .filter(clientId => presentIds.has(clientId))
    .toSorted(byId)[0]
}

/**
 * The outcome I must write, when I'm the finalizer of a decided round. A round
 * nobody rolled in is ended too, so a later roll can't pick over a facilitator
 * chosen by hand.
 */
export function getFinalizerDuty(
  session: DiceSession,
  userId: string,
  presentIds: ReadonlySet<string>,
): FinalizerDuty | undefined {
  if (session.endedAt !== undefined) return
  if (getFinalizerId(session, presentIds) !== userId) return
  const outcome = getRoundOutcome(session)
  return outcome.kind === 'open' ? undefined : outcome
}

/**
 * The finalizer's duty for the round it set out to write, rebuilt from the
 * roll as it is now (a retry runs later): nothing once that round has moved on
 * (restarted, rolled off) or the roll has ended.
 */
export function getCurrentFinalizerDuty(
  current: DiceSession | undefined,
  round: Pick<DiceSession, 'sessionId' | 'round'>,
  userId: string,
  presentIds: ReadonlySet<string>,
): FinalizerDuty | undefined {
  if (current?.sessionId !== round.sessionId || current.round !== round.round) {
    return
  }
  return getFinalizerDuty(current, userId, presentIds)
}

/**
 * Where an end this client sent with a winner stands in the shared roll. An
 * end that shows a different winner may still be overwritten by mine, which
 * can be on its way, so it is waited on too; a pick by hand never is.
 */
export function getWinnerEndState(
  session: DiceSession | undefined,
  end: WinnerEnd,
): WinnerEndState {
  if (session?.sessionId !== end.sessionId || session.pickedByHand) {
    return 'superseded'
  }
  const hasLanded =
    session.endedAt !== undefined && session.winnerId === end.winnerId
  return hasLanded ? 'landed' : 'waiting'
}

/** The next round, with each tied participant pending again. */
export function buildRollOff(
  session: DiceSession,
  tiedIds: string[],
  now: number,
): RollOff {
  const round = session.round + 1
  const entries: Record<string, ParticipantEntry> = {}
  for (const clientId of tiedIds) {
    const entry = session.participants[clientId]
    if (!entry) continue
    entries[clientId] = {
      name: entry.name,
      image: entry.image,
      round,
      status: 'pending',
      history: [...(entry.history ?? []), entry.result ?? 0],
    }
  }
  return { round, roundStartedAt: now, entries }
}

/** The fields that carry over between one participant's attempts. */
function identityOf({ name, image, round, history }: ParticipantEntry) {
  return { name, image, round, ...(history ? { history } : {}) }
}

export function toPromptedEntry(
  entry: ParticipantEntry,
  now: number,
): ParticipantEntry {
  return { ...identityOf(entry), status: 'prompted', promptedAt: now }
}

export function toDismissedEntry(entry: ParticipantEntry): ParticipantEntry {
  return {
    ...identityOf(entry),
    status: 'dismissed',
    promptedAt: entry.promptedAt,
  }
}

export function toSkippedEntry(
  entry: ParticipantEntry,
  now: number,
): ParticipantEntry {
  return {
    ...identityOf(entry),
    status: 'dnr',
    promptedAt: entry.promptedAt,
    resolvedAt: now,
  }
}

export function toRolledEntry(
  entry: ParticipantEntry,
  roll: { result: number; notation: string; color: string },
  now: number,
): ParticipantEntry {
  return {
    ...identityOf(entry),
    status: 'rolled',
    ...roll,
    promptedAt: entry.promptedAt,
    resolvedAt: now,
  }
}

function isSameAttempt(a: ParticipantEntry, b: ParticipantEntry) {
  return (
    a.round === b.round &&
    a.status === b.status &&
    a.promptedAt === b.promptedAt &&
    a.resolvedAt === b.resolvedAt
  )
}

/**
 * My write of `next`, made from my entry as it was then (`base`), may still
 * replace my entry as it is now (`current`). An unanswered entry (pending,
 * choosing, dismissed) is mine to update. A rolled or skipped one only gives
 * way to another answer made from that very entry (rolling after a skip), so
 * a retried write can't undo a roll or skip made since, say in another tab.
 */
export function canReplaceEntry(
  current: ParticipantEntry | undefined,
  base: ParticipantEntry,
  next: ParticipantEntry,
): boolean {
  if (!current) return false
  if (!isResolved(current)) return true
  return isResolved(next) && isSameAttempt(current, base)
}

/**
 * My answer that wasn't delivered is in the shared roll after all: Ably can
 * apply a write whose promise rejected (the ACK was lost). My entry in that
 * roll is that very answer, whether or not it was marked late.
 */
export function hasWriteLanded(
  session: DiceSession | undefined,
  userId: string,
  write: UndeliveredWrite,
): boolean {
  if (session?.sessionId !== write.sessionId) return false
  const mine = session.participants[userId]
  return !!mine && isSameAttempt(mine, write.entry)
}

/**
 * My answer as it should be written now: marked late when the roll has ended
 * by the time it is written, by my own view of the roll.
 */
export function stampLate(
  entry: ParticipantEntry,
  session: DiceSession,
): ParticipantEntry {
  return isResolved(entry) && session.endedAt !== undefined
    ? { ...entry, late: true }
    : entry
}

function getOpenRoundEntry(session: DiceSession, userId: string) {
  if (session.endedAt !== undefined) return
  const entry = session.participants[userId]
  return entry?.round === session.round ? entry : undefined
}

/**
 * My picker should open on its own: I'm in the current round of a roll that is
 * still running and haven't answered. A 'prompted' entry counts too, so a
 * refresh while choosing brings the picker back.
 */
export function shouldAutoPrompt(session: DiceSession, userId: string) {
  const status = getOpenRoundEntry(session, userId)?.status
  return status === 'pending' || status === 'prompted'
}

/**
 * I'm holding up the running round: in it and haven't rolled or skipped (so
 * I can always reopen my picker).
 */
export function isHoldingRound(session: DiceSession, userId: string) {
  const entry = getOpenRoundEntry(session, userId)
  return !!entry && !isResolved(entry)
}

/**
 * I can (re)open my picker: in the running round, not rolled yet, and the
 * round is still waiting on someone (a decided round is never reopened).
 */
export function canReopenPicker(session: DiceSession, userId: string) {
  const entry = getOpenRoundEntry(session, userId)
  return (
    !!entry &&
    entry.status !== 'rolled' &&
    getRoundOutcome(session).kind === 'open'
  )
}

/**
 * A write for the roll and round my picker was opened for still lands on that
 * roll (it may have ended: the roll then shows as late).
 */
export function isTargetCurrent(
  session: DiceSession | undefined,
  userId: string,
  target: PickerTarget,
): session is DiceSession {
  return (
    session?.sessionId === target.sessionId &&
    session.participants[userId]?.round === target.round
  )
}

/**
 * An open picker still applies: its roll and round are current and I haven't
 * rolled or skipped since it opened (say in another tab). A roll ending keeps
 * it open, as a late roll still shows.
 */
export function isPickerStillWanted(
  session: DiceSession | undefined,
  userId: string,
  picker: OpenPicker,
): boolean {
  if (!isTargetCurrent(session, userId, picker)) return false
  const entry = session.participants[userId]
  return !isResolved(entry) || (entry.resolvedAt ?? 0) < picker.openedAt
}

/** Rolls to animate: entries that turned 'rolled' between two snapshots. */
export function getNewlyRolled(
  previous: DiceSession | undefined,
  next: DiceSession | undefined,
  ownId: string,
): Array<{ clientId: string; notation: string; color?: string }> {
  if (!next) return []
  const before =
    previous?.sessionId === next.sessionId ? previous.participants : {}

  return Object.entries(next.participants).flatMap(([clientId, entry]) => {
    if (clientId === ownId || entry.status !== 'rolled' || !entry.notation) {
      return []
    }
    const earlier = before[clientId]
    const wasRolled =
      earlier?.status === 'rolled' && earlier.round === entry.round
    return wasRolled
      ? []
      : [{ clientId, notation: entry.notation, color: entry.color }]
  })
}

function getDisplayStatus(
  clientId: string,
  entry: ParticipantEntry,
  session: DiceSession,
  presentIds: ReadonlySet<string>,
): ParticipantDisplayStatus {
  if (entry.round < session.round) return 'out'
  if (!isResolved(entry) && !presentIds.has(clientId)) return 'left'
  return entry.status
}

function getElapsedMs(
  entry: ParticipantEntry,
  session: DiceSession,
  now: number,
): number | undefined {
  if (entry.round < session.round) return undefined
  const since = entry.promptedAt ?? session.roundStartedAt ?? session.startedAt
  if (isResolved(entry)) return (entry.resolvedAt ?? since) - since
  return (session.endedAt ?? now) - since
}

/** What the dice log shows for one participant. */
export function describeParticipant(
  clientId: string,
  entry: ParticipantEntry,
  session: DiceSession,
  { presentIds, now }: ParticipantContext,
): ParticipantRow {
  const status = getDisplayStatus(clientId, entry, session, presentIds)
  const elapsedMs = getElapsedMs(entry, session, now)
  const isWaiting = status === 'pending' || status === 'prompted'
  const isEnded = session.endedAt !== undefined

  return {
    clientId,
    name: entry.name,
    status,
    result: entry.result,
    color: entry.color,
    history: entry.history ?? [],
    isLate: entry.late === true,
    isLagging: !isEnded && isWaiting && (elapsedMs ?? 0) > LAGGING_AFTER_MS,
    elapsedMs,
  }
}

/** Every participant, current round first (eliminated last), by name. */
export function getParticipantRows(
  session: DiceSession,
  context: ParticipantContext,
): ParticipantRow[] {
  return Object.entries(session.participants)
    .map(([clientId, entry]) =>
      describeParticipant(clientId, entry, session, context),
    )
    .toSorted(
      (a, b) =>
        Number(a.status === 'out') - Number(b.status === 'out') ||
        a.name.localeCompare(b.name),
    )
}

/** The roll as it stood when it ended: answers that came in later left out. */
function withoutLateAnswers(session: DiceSession): DiceSession {
  const participants = Object.fromEntries(
    Object.entries(session.participants).filter(([, entry]) => !entry.late),
  )
  return { ...session, participants }
}

/**
 * The headline under the dice log's participant list. A facilitator picked by
 * hand replaces whatever the dice said, as the chosen facilitator is them.
 */
export function getRollSummary(session: DiceSession): RollSummary {
  const nameOf = (clientId: string) =>
    session.participants[clientId]?.name ?? 'Someone'

  if (session.pickedByHand && session.winnerId) {
    const name = session.winnerName ?? nameOf(session.winnerId)
    return { kind: 'picked', name }
  }

  // A late answer never changes how the roll ended.
  const outcome = getRoundOutcome(withoutLateAnswers(session))
  if (session.endedAt !== undefined) {
    return session.winnerId
      ? { kind: 'winner', name: nameOf(session.winnerId) }
      : { kind: 'no-winner', nobodyRolled: outcome.kind === 'no-winner' }
  }

  switch (outcome.kind) {
    case 'winner': {
      return { kind: 'winner', name: nameOf(outcome.winnerId) }
    }
    case 'tie': {
      return { kind: 'tie', names: outcome.tiedIds.map(id => nameOf(id)) }
    }
    case 'no-winner': {
      return { kind: 'no-winner', nobodyRolled: true }
    }
    default: {
      return session.round > 1
        ? {
            kind: 'roll-off',
            names: currentRoundEntries(session).map(([, entry]) => entry.name),
          }
        : { kind: 'in-progress' }
    }
  }
}
