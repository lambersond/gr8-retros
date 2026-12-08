import { useMemo } from 'react'
import { useVotingRoster } from './use-voting-roster'
import { getVotingProgress } from './utils'

// A participant counts as "voted" once their submission is in the shared
// state, i.e. after they click "Cast My Votes", not on each live vote click.
// Both sides count only the people present who may vote, so someone who cast
// and left neither inflates "voted" nor blocks "All votes are in".
export function useVotingProgress() {
  const roster = useVotingRoster()
  return useMemo(() => getVotingProgress(roster), [roster])
}
