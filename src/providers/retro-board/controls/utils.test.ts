import {
  clampVotingLimit,
  getVoteSubmission,
  isSessionLead,
  tallyVotes,
} from './utils'

describe('providers/retro-board/controls/utils', () => {
  describe('tallyVotes', () => {
    it('groups each voted-for id with its voters', () => {
      expect(
        tallyVotes({
          ann: ['card-1', 'card-2'],
          bob: ['card-1'],
          cat: ['card-1', 'card-1'],
        }),
      ).toEqual({
        'card-1': ['ann', 'bob', 'cat', 'cat'],
        'card-2': ['ann'],
      })
    })

    it('returns no results when nobody voted', () => {
      expect(tallyVotes({})).toEqual({})
      expect(tallyVotes({ ann: [] })).toEqual({})
    })
  })

  describe('getVoteSubmission', () => {
    it.each([
      ['votes cast', 'me', { me: ['card-1'] }, ['card-1']],
      ['an empty cast (still cast)', 'me', { me: [] }, []],
      ['nothing for someone yet to cast', 'me', { ann: ['card-1'] }, undefined],
      ['nothing for an inherited key', 'toString', {}, undefined],
    ])('returns %s', (_, userId, submissions, expected) => {
      expect(getVoteSubmission(submissions, userId)).toEqual(expected)
    })
  })

  describe('clampVotingLimit', () => {
    it.each([
      [3, 3],
      [1, 1],
      [100, 100],
      [0, 1],
      [-4, 1],
      [101, 100],
      [2.6, 3],
      [Number.NaN, 1],
      [Number.POSITIVE_INFINITY, 100],
    ])('turns %p into %p', (limit, expected) => {
      expect(clampVotingLimit(limit)).toBe(expected)
    })
  })

  describe('isSessionLead', () => {
    it.each([
      ['the chosen facilitator leads', 'me', false, true],
      ['a Facilitator does not while someone is chosen', 'ann', true, false],
      ['a Facilitator leads while nobody is chosen', undefined, true, true],
      ['nobody else leads', undefined, false, false],
    ])('%s', (_, chosenFacilitatorId, hasFacilitator, expected) => {
      expect(
        isSessionLead({ chosenFacilitatorId, userId: 'me', hasFacilitator }),
      ).toBe(expected)
    })
  })
})
