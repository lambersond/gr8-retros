export type RosterEntry = {
  id: string
  name: string
  image?: string
}

/**
 * Where everyone stands in the current vote. `pending` and `submitted` are
 * the people present who may vote; `departed` cast their votes and left.
 */
export type VotingRoster = {
  pending: RosterEntry[]
  submitted: RosterEntry[]
  departed: RosterEntry[]
}

export type VotingProgress = {
  voted: number
  votingMembers: number
  percentage: number
}
