import { getVotingProgress, getVotingRoster } from './utils'
import { BoardRole } from '@/enums'
import type { VotingRoster } from './types'
import type { ViewingMembers } from '@/providers/viewing-members'
import type { BoardMember } from '@/types'

const viewer = (name: string, role: BoardRole = BoardRole.MEMBER) => ({
  name,
  image: `${name}.png`,
  isAuthenticated: true,
  role,
})

const member = (id: string, role: BoardRole): BoardMember => ({
  role,
  permissionMask: 0,
  user: { id, name: `Member ${id}`, image: undefined },
})

const names = (entries: { name: string }[]) => entries.map(entry => entry.name)

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `u${index}`,
    name: `User ${index}`,
  }))
const rosterOf = (
  pending: number,
  submitted: number,
  departed = 0,
): VotingRoster => ({
  pending: people(pending),
  submitted: people(submitted),
  departed: people(departed),
})

describe('components/board-controls/voting/utils', () => {
  describe('getVotingRoster', () => {
    it('splits the people present into pending and submitted, by name', () => {
      const viewing: ViewingMembers = {
        u3: viewer('Cat'),
        u1: viewer('Ann'),
        u2: viewer('Bob'),
        u4: viewer('Dan', BoardRole.VIEWER),
      }

      const roster = getVotingRoster(viewing, [], { u3: [], u2: ['c1'] }, false)

      expect(names(roster.pending)).toEqual(['Ann', 'Dan'])
      expect(names(roster.submitted)).toEqual(['Bob', 'Cat'])
      expect(roster.departed).toEqual([])
      expect(roster.pending[0]).toEqual({
        id: 'u1',
        name: 'Ann',
        image: 'Ann.png',
      })
    })

    it.each([
      {
        scenario: 'a guest viewer is left out',
        presenceRole: BoardRole.VIEWER,
        memberRole: undefined,
        eligible: false,
      },
      {
        scenario: 'a member with a stale presence role (promotion) counts',
        presenceRole: BoardRole.VIEWER,
        memberRole: BoardRole.MEMBER,
        eligible: true,
      },
      {
        scenario: 'a stale presence role (demotion) is ignored',
        presenceRole: BoardRole.MEMBER,
        memberRole: BoardRole.VIEWER,
        eligible: false,
      },
      {
        scenario: 'a non-member falls back to their presence role',
        presenceRole: BoardRole.FACILITATOR,
        memberRole: undefined,
        eligible: true,
      },
    ])(
      'on a members-only board, $scenario',
      ({ presenceRole, memberRole, eligible }) => {
        const boardMembers = memberRole ? [member('u1', memberRole)] : []

        const roster = getVotingRoster(
          { u1: viewer('Ann', presenceRole) },
          boardMembers,
          {},
          true,
        )

        expect(roster.pending).toHaveLength(eligible ? 1 : 0)
      },
    )

    it('lists who cast and left, named from the member list or as Guest', () => {
      const roster = getVotingRoster(
        { u1: viewer('Ann') },
        [member('u2', BoardRole.MEMBER)],
        { u1: ['c1'], u2: ['c1'], guest: ['c2'] },
        false,
      )

      expect(roster.departed).toEqual([
        { id: 'guest', name: 'Guest', image: undefined },
        { id: 'u2', name: 'Member u2', image: undefined },
      ])
      expect(names(roster.submitted)).toEqual(['Ann'])
    })

    it('leaves out someone present who may not vote, even after casting', () => {
      const roster = getVotingRoster(
        { u1: viewer('Ann', BoardRole.VIEWER) },
        [],
        { u1: ['c1'] },
        true,
      )

      expect(roster).toEqual({ pending: [], submitted: [], departed: [] })
    })
  })

  describe('getVotingProgress', () => {
    it.each([
      ['nobody can vote', rosterOf(0, 0), 0, 0, 0],
      ['one of three is in', rosterOf(2, 1), 1, 3, 33],
      ['everyone present is in', rosterOf(0, 2), 2, 2, 100],
      // Votes from people who left don't count, so this is not "all in".
      ['someone who cast has left', rosterOf(1, 1, 1), 1, 2, 50],
    ])(
      'counts the present voters when %s',
      (_, input, voted, votingMembers, percentage) => {
        expect(getVotingProgress(input)).toEqual({
          voted,
          votingMembers,
          percentage,
        })
      },
    )
  })
})
