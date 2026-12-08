import { LAGGING_AFTER_MS, STALE_SESSION_MS } from './constants'
import {
  buildRollOff,
  canReopenPicker,
  canReplaceEntry,
  countUnresolved,
  createSessionSeed,
  describeParticipant,
  getCurrentFinalizerDuty,
  getFacilitatorCandidates,
  getFinalizerDuty,
  getFinalizerId,
  getNewlyRolled,
  getParticipantRows,
  getRollSummary,
  getRoundLeader,
  getRoundOutcome,
  getWinnerEndState,
  hasWriteLanded,
  isHoldingRound,
  isPickerStillWanted,
  isSessionStale,
  isSessionUnfinished,
  shouldAutoPrompt,
  stampLate,
  toRolledEntry,
} from './utils'
import { BoardRole } from '@/enums'
import type { DiceSession, ParticipantEntry, ParticipantStatus } from './types'
import type { ViewingMembers } from '@/providers/viewing-members'
import type { BoardMember } from '@/types'

const viewer = (role: BoardRole) => ({
  name: `name-${role}`,
  image: `image-${role}`,
  isAuthenticated: true,
  role,
})

const member = (id: string, role: BoardRole): BoardMember => ({
  role,
  permissionMask: 0,
  user: { id, name: id, image: undefined },
})

const entry = (
  status: ParticipantStatus,
  overrides: Partial<ParticipantEntry> = {},
): ParticipantEntry => ({
  name: 'Name',
  image: 'image.png',
  round: 1,
  status,
  ...(status === 'rolled' ? { result: 10, notation: '1d20@10' } : {}),
  ...overrides,
})

const rolled = (result: number, overrides: Partial<ParticipantEntry> = {}) =>
  entry('rolled', { result, notation: `1d20@${result}`, ...overrides })

const session = (
  participants: Record<string, ParticipantEntry>,
  overrides: Partial<DiceSession> = {},
): DiceSession => ({
  sessionId: 'session-1',
  initiatorId: 'ann',
  startedAt: 1000,
  roundStartedAt: 1000,
  round: 1,
  participants,
  ...overrides,
})

describe('providers/retro-board/facilitator-dice/utils', () => {
  describe('getFacilitatorCandidates', () => {
    it.each([
      {
        scenario: 'member role wins over a stale presence role (promotion)',
        presenceRole: BoardRole.VIEWER,
        memberRole: BoardRole.MEMBER,
        isClaimed: true,
        eligible: true,
      },
      {
        scenario: 'member role wins over a stale presence role (demotion)',
        presenceRole: BoardRole.MEMBER,
        memberRole: BoardRole.VIEWER,
        isClaimed: true,
        eligible: false,
      },
      {
        scenario: 'non-members fall back to their presence role',
        presenceRole: BoardRole.ADMIN,
        memberRole: undefined,
        isClaimed: true,
        eligible: true,
      },
      {
        scenario: 'viewers of a claimed board are not eligible',
        presenceRole: BoardRole.VIEWER,
        memberRole: undefined,
        isClaimed: true,
        eligible: false,
      },
      {
        scenario: 'everyone on an unclaimed board is eligible',
        presenceRole: BoardRole.VIEWER,
        memberRole: undefined,
        isClaimed: false,
        eligible: true,
      },
    ])('$scenario', ({ presenceRole, memberRole, isClaimed, eligible }) => {
      const viewingMembers: ViewingMembers = { 'user-1': viewer(presenceRole) }
      const boardMembers = memberRole ? [member('user-1', memberRole)] : []

      const candidates = getFacilitatorCandidates(
        viewingMembers,
        boardMembers,
        isClaimed,
      )

      expect(candidates).toEqual(
        eligible
          ? [
              {
                clientId: 'user-1',
                name: `name-${presenceRole}`,
                image: `image-${presenceRole}`,
              },
            ]
          : [],
      )
    })

    it('only includes members who are currently viewing the board', () => {
      const candidates = getFacilitatorCandidates(
        {},
        [member('offline-owner', BoardRole.OWNER)],
        true,
      )

      expect(candidates).toEqual([])
    })
  })

  it('createSessionSeed starts every candidate pending in round 1', () => {
    expect(
      createSessionSeed({
        sessionId: 's',
        initiatorId: 'ann',
        now: 5,
        candidates: [{ clientId: 'bob', name: 'Bob', image: 'bob.png' }],
      }),
    ).toEqual({
      fields: {
        sessionId: 's',
        initiatorId: 'ann',
        startedAt: 5,
        roundStartedAt: 5,
        round: 1,
      },
      participants: {
        bob: { name: 'Bob', image: 'bob.png', round: 1, status: 'pending' },
      },
    })
  })

  describe('getRoundOutcome', () => {
    it.each([
      [
        'a pending participant holds the round open',
        { a: rolled(5), b: entry('pending') },
        { kind: 'open' },
      ],
      [
        'a choosing participant holds the round open',
        { a: rolled(5), b: entry('prompted') },
        { kind: 'open' },
      ],
      [
        'a dismissed participant holds the round open',
        { a: rolled(5), b: entry('dismissed') },
        { kind: 'open' },
      ],
      [
        'the highest roll wins; a DNR does not block',
        { a: rolled(5), b: rolled(17), c: entry('dnr') },
        { kind: 'winner', winnerId: 'b' },
      ],
      [
        'a tie at the top goes to a roll-off',
        { b: rolled(17), a: rolled(17), c: rolled(3) },
        { kind: 'tie', tiedIds: ['a', 'b'] },
      ],
      [
        'nobody rolling means no winner',
        { a: entry('dnr'), b: entry('dnr') },
        { kind: 'no-winner' },
      ],
      ['a roll without participants has no winner', {}, { kind: 'no-winner' }],
    ])('%s', (_, participants, expected) => {
      expect(getRoundOutcome(session(participants))).toEqual(expected)
    })

    it('only counts the current round of a roll-off', () => {
      const rollOff = session(
        {
          out: rolled(19, { round: 1 }),
          a: rolled(4, { round: 2, history: [20] }),
          b: rolled(9, { round: 2, history: [20] }),
        },
        { round: 2 },
      )

      expect(getRoundOutcome(rollOff)).toEqual({
        kind: 'winner',
        winnerId: 'b',
      })
    })
  })

  it.each([
    ['the unique leader so far', { a: rolled(5), b: entry('pending') }, 'a'],
    ['nobody while tied', { a: rolled(5), b: rolled(5) }, undefined],
    ['nobody before anyone rolls', { a: entry('prompted') }, undefined],
  ])('getRoundLeader is %s', (_, participants, expected) => {
    expect(getRoundLeader(session(participants))).toBe(expected)
  })

  it('countUnresolved counts the current round only', () => {
    const rollOff = session(
      {
        out: entry('pending', { round: 1 }),
        a: entry('prompted', { round: 2 }),
        b: entry('dnr', { round: 2 }),
      },
      { round: 2 },
    )
    expect(countUnresolved(rollOff)).toBe(1)
  })

  it.each([
    ['open', session({ a: entry('pending') }), true],
    [
      'tied (a roll-off is next)',
      session({ a: rolled(3), b: rolled(3) }),
      true,
    ],
    ['decided', session({ a: rolled(3), b: entry('dnr') }), false],
    ['nobody rolled', session({ a: entry('dnr') }), false],
    ['ended', session({ a: entry('pending') }, { endedAt: 5 }), false],
  ])('isSessionUnfinished: %s => %s', (_, value, expected) => {
    expect(isSessionUnfinished(value)).toBe(expected)
  })

  it.each([
    [STALE_SESSION_MS, false],
    [STALE_SESSION_MS + 1, true],
  ])('isSessionStale %s ms after the start => %s', (age, expected) => {
    expect(isSessionStale(session({}), 1000 + age)).toBe(expected)
  })

  describe('getFinalizerId', () => {
    const value = session({ zed: entry('pending'), bob: entry('pending') })

    it.each([
      ['the initiator while present', ['ann', 'bob', 'zed'], 'ann'],
      ['the lowest present participant otherwise', ['zed', 'bob'], 'bob'],
      ['nobody when no participant is present', ['eve'], undefined],
    ])('is %s', (_, present, expected) => {
      expect(getFinalizerId(value, new Set(present))).toBe(expected)
    })
  })

  describe('getFinalizerDuty', () => {
    const present = new Set(['ann', 'bob'])

    it.each([
      [
        'a winner, for the finalizer',
        session({ bob: rolled(4) }),
        'ann',
        { kind: 'winner', winnerId: 'bob' },
      ],
      [
        'nothing for anyone else',
        session({ bob: rolled(4) }),
        'bob',
        undefined,
      ],
      [
        'nothing once ended',
        session({ bob: rolled(4) }, { endedAt: 2 }),
        'ann',
        undefined,
      ],
      [
        'nothing while open',
        session({ bob: entry('pending') }),
        'ann',
        undefined,
      ],
      [
        'ending a round nobody rolled in',
        session({ bob: entry('dnr') }),
        'ann',
        { kind: 'no-winner' },
      ],
    ])('is %s', (_, value, userId, expected) => {
      expect(getFinalizerDuty(value, userId, present)).toEqual(expected)
    })
  })

  describe('getCurrentFinalizerDuty (a retry, as the roll is now)', () => {
    const decided = session({ bob: rolled(4) })
    const round = { sessionId: 'session-1', round: 1 }

    it.each([
      [
        'the duty while the round is unchanged',
        decided,
        { kind: 'winner', winnerId: 'bob' },
      ],
      [
        'nothing once restarted',
        { ...decided, sessionId: 'session-2' },
        undefined,
      ],
      ['nothing once rolled off', { ...decided, round: 2 }, undefined],
      ['nothing once ended', { ...decided, endedAt: 5 }, undefined],
      ['nothing once the roll is gone', undefined, undefined],
    ])('%s', (_, current, expected) => {
      expect(
        getCurrentFinalizerDuty(current, round, 'ann', new Set(['ann'])),
      ).toEqual(expected)
    })
  })

  it('buildRollOff re-pends the tied in the next round, keeping their results', () => {
    const value = session({
      a: rolled(17, { color: '#f00', promptedAt: 2, resolvedAt: 3 }),
      b: rolled(17, { history: [12] }),
      c: rolled(3),
    })

    expect(buildRollOff(value, ['a', 'b'], 50)).toEqual({
      round: 2,
      roundStartedAt: 50,
      entries: {
        a: { ...entry('pending', { round: 2 }), history: [17] },
        b: { ...entry('pending', { round: 2 }), history: [12, 17] },
      },
    })
  })

  it('toRolledEntry keeps identity and prompt time, replacing the attempt', () => {
    const previous = entry('dnr', {
      promptedAt: 2,
      resolvedAt: 3,
      history: [9],
    })

    expect(
      toRolledEntry(
        previous,
        { result: 7, notation: '1d20@7', color: '#0f0' },
        9,
      ),
    ).toEqual({
      ...entry('rolled'),
      result: 7,
      notation: '1d20@7',
      color: '#0f0',
      history: [9],
      promptedAt: 2,
      resolvedAt: 9,
    })
  })

  describe('picker rules', () => {
    it.each([
      ['pending', entry('pending'), {}, true, true],
      ['choosing (after a refresh)', entry('prompted'), {}, true, true],
      ['dismissed', entry('dismissed'), {}, false, true],
      ['skipped while others choose', entry('dnr'), {}, false, true],
      ['rolled', rolled(4), {}, false, false],
      ['in an ended roll', entry('pending'), { endedAt: 5 }, false, false],
      ['out of the roll-off', entry('pending'), { round: 2 }, false, false],
    ])(
      'when %s: auto-prompt %s, reopen %s',
      (_, mine, overrides, autoPrompt, reopen) => {
        const value = session({ me: mine, ann: entry('prompted') }, overrides)
        expect(shouldAutoPrompt(value, 'me')).toBe(autoPrompt)
        expect(canReopenPicker(value, 'me')).toBe(reopen)
      },
    )

    it.each([
      ['pending', entry('pending'), {}, true],
      ['dismissed', entry('dismissed'), {}, true],
      ['skipped', entry('dnr'), {}, false],
      ['in an ended roll', entry('dismissed'), { endedAt: 5 }, false],
      ['out of the roll-off', entry('dismissed'), { round: 2 }, false],
    ])('holds up the round when %s => %s', (_, mine, overrides, expected) => {
      const value = session({ me: mine }, overrides)
      expect(isHoldingRound(value, 'me')).toBe(expected)
    })

    it('never reopens a decided round, such as one everybody skipped', () => {
      const allSkipped = session({ me: entry('dnr'), ann: entry('dnr') })

      expect(canReopenPicker(allSkipped, 'me')).toBe(false)
    })

    it('never prompts someone who is not a participant', () => {
      expect(shouldAutoPrompt(session({}), 'me')).toBe(false)
    })

    const picker = { sessionId: 'session-1', round: 1, openedAt: 100 }
    it.each([
      ['still choosing', session({ me: entry('prompted') }), true],
      [
        'reopened after skipping',
        session({ me: entry('dnr', { resolvedAt: 50 }) }),
        true,
      ],
      [
        'rolled since (another tab)',
        session({ me: rolled(3, { resolvedAt: 150 }) }),
        false,
      ],
      [
        'the roll ended (late rolls still count)',
        session({ me: entry('prompted') }, { endedAt: 120 }),
        true,
      ],
      [
        'the roll was restarted',
        session({ me: entry('pending') }, { sessionId: 'session-2' }),
        false,
      ],
      ['the roll is gone', undefined, false],
    ])('keeps the picker open when %s => %s', (_, value, expected) => {
      expect(isPickerStillWanted(value, 'me', picker)).toBe(expected)
    })
  })

  it.each([
    ['a roll once the roll ended', true, rolled(4), { endedAt: 5 }],
    ['a skip once the roll ended', true, entry('dnr'), { endedAt: 5 }],
    ['a roll while it runs', undefined, rolled(4), {}],
    ['an unanswered entry', undefined, entry('dismissed'), { endedAt: 5 }],
  ])('stampLate: %s => late %s', (_, late, mine, overrides) => {
    expect(stampLate(mine, session({ me: mine }, overrides)).late).toBe(late)
  })

  describe('canReplaceEntry', () => {
    const prompted = entry('prompted', { promptedAt: 2 })
    const skipped = entry('dnr', { promptedAt: 2, resolvedAt: 3 })
    const myRoll = rolled(7, { promptedAt: 2, resolvedAt: 4 })

    it.each([
      ['an unanswered entry, by any write', prompted, skipped, myRoll, true],
      [
        'my earlier prompt that landed since',
        prompted,
        entry('pending'),
        myRoll,
        true,
      ],
      ['a roll made since (another tab)', rolled(9), prompted, myRoll, false],
      ['a skip made since', skipped, prompted, myRoll, false],
      ['the skip my roll was made from', skipped, skipped, myRoll, true],
      ['a skip, by an unanswered entry', skipped, skipped, prompted, false],
      ['a roll, by a stale prompt', myRoll, entry('pending'), prompted, false],
      ['a missing entry', undefined, prompted, myRoll, false],
    ])('%s => %s', (_, current, base, next, expected) => {
      expect(canReplaceEntry(current, base, next)).toBe(expected)
    })
  })

  describe('getWinnerEndState', () => {
    const end = { sessionId: 'session-1', winnerId: 'bob', sentAt: 1 }

    it.each([
      ['the end is on its way', session({}), 'waiting'],
      [
        'the roll ended with that winner',
        session({}, { endedAt: 5, winnerId: 'bob' }),
        'landed',
      ],
      [
        'it ended otherwise, which mine may still overwrite',
        session({}, { endedAt: 5 }),
        'waiting',
      ],
      [
        'the roll was restarted',
        session({}, { sessionId: 'session-2' }),
        'superseded',
      ],
      [
        'a facilitator was picked by hand, even that winner',
        session({}, { endedAt: 5, winnerId: 'bob', pickedByHand: true }),
        'superseded',
      ],
      ['the roll is gone', undefined, 'superseded'],
    ])('%s => %s', (_, value, expected) => {
      expect(getWinnerEndState(value, end)).toBe(expected)
    })
  })

  describe('hasWriteLanded', () => {
    const prompted = entry('prompted', { promptedAt: 2 })
    const myRoll = rolled(7, { promptedAt: 2, resolvedAt: 4 })
    const write = {
      sessionId: 'session-1',
      round: 1,
      base: prompted,
      entry: myRoll,
    }

    it.each([
      ['my answer is in the roll', session({ me: myRoll }), true],
      [
        'it is, marked late',
        session({ me: { ...myRoll, late: true } }, { endedAt: 3 }),
        true,
      ],
      ['my entry is still the old one', session({ me: prompted }), false],
      [
        'another answer is there (another tab)',
        session({ me: rolled(7, { promptedAt: 2, resolvedAt: 5 }) }),
        false,
      ],
      [
        'it is in another roll',
        session({ me: myRoll }, { sessionId: 'session-2' }),
        false,
      ],
      ['there is no roll', undefined, false],
    ])('%s => %s', (_, value, expected) => {
      expect(hasWriteLanded(value, 'me', write)).toBe(expected)
    })
  })

  describe('getNewlyRolled', () => {
    const before = session({
      me: entry('prompted'),
      bob: entry('prompted'),
      cat: rolled(4),
    })

    it('returns others whose entries just turned rolled', () => {
      const after = session({
        me: rolled(9),
        bob: rolled(12, { color: '#00f' }),
        cat: rolled(4),
      })

      expect(getNewlyRolled(before, after, 'me')).toEqual([
        { clientId: 'bob', notation: '1d20@12', color: '#00f' },
      ])
    })

    it('replays a roll-off re-roll', () => {
      const tied = session({ bob: rolled(17) })
      const reRolled = session(
        { bob: rolled(5, { round: 2, history: [17] }) },
        { round: 2 },
      )

      expect(getNewlyRolled(tied, reRolled, 'me')).toEqual([
        { clientId: 'bob', notation: '1d20@5' },
      ])
    })

    it('treats every roll of a newly started session as new', () => {
      const restarted = session({ bob: rolled(2) }, { sessionId: 'session-2' })

      expect(getNewlyRolled(before, restarted, 'me')).toHaveLength(1)
    })
  })

  describe('describeParticipant', () => {
    const context = { presentIds: new Set(['me']), now: 1000 + 30_000 }

    it.each([
      [
        'left: unresolved and no longer on the board',
        'gone',
        entry('prompted', { promptedAt: 1000 }),
        {},
        { status: 'left', isLagging: false },
      ],
      [
        'lagging: choosing for too long',
        'me',
        entry('prompted', { promptedAt: 1000 }),
        {},
        { status: 'prompted', isLagging: true, elapsedMs: 30_000 },
      ],
      [
        'not lagging: just reopened the picker',
        'me',
        entry('prompted', { promptedAt: 30_000 }),
        {},
        { isLagging: false, elapsedMs: 1000 },
      ],
      [
        'out: eliminated in an earlier round',
        'me',
        rolled(4),
        { round: 2 },
        { status: 'out', result: 4, elapsedMs: undefined },
      ],
      [
        'late: rolled after the roll ended (as its writer saw it)',
        'me',
        rolled(20, { promptedAt: 1000, resolvedAt: 9000, late: true }),
        { endedAt: 5000 },
        { status: 'rolled', isLate: true, elapsedMs: 8000 },
      ],
      [
        'rolled in time (and still counted if they left)',
        'gone',
        rolled(20, { resolvedAt: 3000 }),
        { endedAt: 5000 },
        { status: 'rolled', isLate: false, elapsedMs: 2000 },
      ],
      [
        'in time though its clock runs ahead of the one that ended the roll',
        'me',
        rolled(20, { resolvedAt: 9000 }),
        { endedAt: 5000 },
        { status: 'rolled', isLate: false },
      ],
    ])('%s', (_, clientId, mine, overrides, expected) => {
      const value = session({ [clientId]: mine }, overrides)
      expect(describeParticipant(clientId, mine, value, context)).toMatchObject(
        expected,
      )
    })
  })

  it('getParticipantRows lists the current round by name, then those out', () => {
    const value = session(
      {
        out: rolled(3, { name: 'Aaron', round: 1 }),
        zoe: entry('pending', { name: 'Zoe', round: 2 }),
        bea: entry('pending', { name: 'Bea', round: 2 }),
      },
      { round: 2 },
    )

    const rows = getParticipantRows(value, { presentIds: new Set(), now: 0 })

    expect(rows.map(row => row.name)).toEqual(['Bea', 'Zoe', 'Aaron'])
  })

  describe('getRollSummary', () => {
    it.each([
      [
        'in progress',
        session({ a: entry('pending') }),
        { kind: 'in-progress' },
      ],
      [
        'a roll-off in progress',
        session(
          {
            a: entry('pending', { name: 'Ann', round: 2 }),
            b: rolled(3, { name: 'Bob', round: 2 }),
          },
          { round: 2 },
        ),
        { kind: 'roll-off', names: ['Ann', 'Bob'] },
      ],
      [
        'a tie awaiting its roll-off',
        session({
          a: rolled(9, { name: 'Ann' }),
          b: rolled(9, { name: 'Bob' }),
        }),
        { kind: 'tie', names: ['Ann', 'Bob'] },
      ],
      [
        'the decided winner, before it is written',
        session({ a: rolled(9, { name: 'Ann' }) }),
        { kind: 'winner', name: 'Ann' },
      ],
      [
        'the recorded winner of an ended roll',
        session(
          { a: rolled(1, { name: 'Ann' }), b: rolled(9, { name: 'Bob' }) },
          { endedAt: 5, winnerId: 'a' },
        ),
        { kind: 'winner', name: 'Ann' },
      ],
      [
        'no winner after an early end',
        session({ a: entry('pending') }, { endedAt: 5 }),
        { kind: 'no-winner', nobodyRolled: false },
      ],
      [
        'no winner when everybody skipped',
        session({ a: entry('dnr') }),
        { kind: 'no-winner', nobodyRolled: true },
      ],
      [
        'no winner once a round everybody skipped is ended',
        session({ a: entry('dnr') }, { endedAt: 5 }),
        { kind: 'no-winner', nobodyRolled: true },
      ],
      [
        'someone who never rolled, picked by hand',
        session(
          { a: rolled(9, { name: 'Ann' }) },
          {
            endedAt: 5,
            winnerId: 'c',
            winnerName: 'Cat',
            pickedByHand: true,
          },
        ),
        { kind: 'picked', name: 'Cat' },
      ],
      [
        'a participant picked by hand after the roll was won',
        session(
          { a: rolled(9, { name: 'Ann' }), b: rolled(3, { name: 'Bob' }) },
          { endedAt: 5, winnerId: 'b', pickedByHand: true },
        ),
        { kind: 'picked', name: 'Bob' },
      ],
      [
        'nobody rolled, still, when a late roll follows a round everybody skipped',
        session(
          { a: entry('dnr'), b: rolled(7, { late: true }) },
          { endedAt: 5 },
        ),
        { kind: 'no-winner', nobodyRolled: true },
      ],
    ])('%s', (_, value, expected) => {
      expect(getRollSummary(value)).toEqual(expected)
    })
  })

  it('lagging starts after the threshold', () => {
    const value = session({ me: entry('pending') })
    const at = (elapsed: number) =>
      describeParticipant('me', value.participants.me, value, {
        presentIds: new Set(['me']),
        now: 1000 + elapsed,
      }).isLagging

    expect([at(LAGGING_AFTER_MS), at(LAGGING_AFTER_MS + 1)]).toEqual([
      false,
      true,
    ])
  })
})
