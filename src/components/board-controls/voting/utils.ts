import { BoardRole } from '@/enums'
import { hasMinimumRole } from '@/lib/roles'
import type { RosterEntry, VotingProgress, VotingRoster } from './types'
import type { VoteSubmissions } from '@/providers/retro-board/controls/types'
import type { ViewingMembers } from '@/providers/viewing-members'
import type { BoardMember } from '@/types'

const UNKNOWN_NAME = 'Guest'

const byName = (a: RosterEntry, b: RosterEntry) => a.name.localeCompare(b.name)

/**
 * Splits the vote into who still has to cast, who has, and who cast and
 * left. Only people present count towards the vote; on a members-only board,
 * only those with the Member role or above. The role comes from the board's
 * member list, which stays current as people are promoted; the role a viewer
 * announces in presence is the fallback for viewers who aren't members
 * (e.g. guests). Same approach as getFacilitatorCandidates.
 */
export function getVotingRoster(
  viewingMembers: ViewingMembers,
  boardMembers: BoardMember[],
  submissions: VoteSubmissions,
  membersOnly: boolean,
): VotingRoster {
  const memberById = new Map(
    boardMembers.map(member => [member.user.id, member]),
  )
  const pending: RosterEntry[] = []
  const submitted: RosterEntry[] = []

  for (const [id, viewer] of Object.entries(viewingMembers)) {
    const role = memberById.get(id)?.role ?? viewer.role
    if (membersOnly && !hasMinimumRole(BoardRole.MEMBER, role)) continue
    const entry = { id, name: viewer.name, image: viewer.image }
    if (Object.hasOwn(submissions, id)) submitted.push(entry)
    else pending.push(entry)
  }

  const departed = Object.keys(submissions)
    .filter(id => !Object.hasOwn(viewingMembers, id))
    .map(id => {
      const user = memberById.get(id)?.user
      return { id, name: user?.name ?? UNKNOWN_NAME, image: user?.image }
    })

  return {
    pending: pending.toSorted(byName),
    submitted: submitted.toSorted(byName),
    departed: departed.toSorted(byName),
  }
}

/** Votes in out of everyone present who can vote. */
export function getVotingProgress({
  pending,
  submitted,
}: VotingRoster): VotingProgress {
  const voted = submitted.length
  const votingMembers = pending.length + submitted.length
  const percentage =
    votingMembers > 0 ? Math.round((voted / votingMembers) * 100) : 0
  return { voted, votingMembers, percentage }
}
