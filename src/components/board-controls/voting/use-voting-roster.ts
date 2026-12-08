import { useMemo } from 'react'
import { getVotingRoster } from './utils'
import {
  useBoardMembers,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import { useBoardControlsState } from '@/providers/retro-board/controls'
import { useViewingMembers } from '@/providers/viewing-members'

// Who still has to vote, who has, and who voted and left, from the shared
// submissions and the people on the board right now.
export function useVotingRoster() {
  const submissions = useBoardControlsState(s => s.voteSubmissions)
  const boardMembers = useBoardMembers()
  const {
    settings: {
      voting: {
        subsettings: {
          restricted: { enabled: membersOnly },
        },
      },
    },
  } = useBoardSettings()
  const { viewingMembers } = useViewingMembers()

  return useMemo(
    () =>
      getVotingRoster(viewingMembers, boardMembers, submissions, membersOnly),
    [viewingMembers, boardMembers, submissions, membersOnly],
  )
}
