import { useMemo } from 'react'
import { omit } from 'lodash'
import { useRouter } from 'next/navigation'
import { BoardSettingsMessageType } from '../enums'
import { useBoardSettingsDispatch } from '../provider'
import { useAuth } from '@/hooks/use-auth'
import { useBoardMemberships } from '@/providers/board-memberships'

export function useBoardSettingsMessageHandlers() {
  const dispatch = useBoardSettingsDispatch()
  const { fetchBoards } = useBoardMemberships()
  const router = useRouter()
  const { user } = useAuth()

  const handlers = useMemo(() => {
    const h: Partial<
      Record<BoardSettingsMessageType, (data: any, name?: string) => void>
    > = {
      [BoardSettingsMessageType.UPDATE_BOARD_SETTINGS]: data => {
        dispatch({
          type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
          // This may have been sent just before everyone switched to the canvas
          // or back, so what it says of that is left out: see `useBoardReload`.
          payload: omit(data.payload, 'isCanvas'),
        })
      },
      [BoardSettingsMessageType.UPDATE_BOARD_NAME]: data => {
        dispatch({
          type: BoardSettingsMessageType.UPDATE_BOARD_NAME,
          payload: data.payload,
        })
      },
      [BoardSettingsMessageType.CREATE_INVITATION_LINK]: data => {
        dispatch({
          type: BoardSettingsMessageType.CREATE_INVITATION_LINK,
          payload: data.payload,
        })
      },
      [BoardSettingsMessageType.REVOKE_INVITATION_LINK]: () => {
        dispatch({
          type: BoardSettingsMessageType.REVOKE_INVITATION_LINK,
        })
      },
      [BoardSettingsMessageType.NEW_MEMBER_ADDED]: data => {
        dispatch({
          type: BoardSettingsMessageType.NEW_MEMBER_ADDED,
          payload: data.payload,
        })
        // Permissions come from settings.members (dispatched above), but the
        // account popover's board list still reads the memberships cache.
        if (data.payload.user.id === user?.id) {
          fetchBoards(true)
        }
      },
      [BoardSettingsMessageType.MEMBER_REMOVED]: data => {
        dispatch({
          type: BoardSettingsMessageType.MEMBER_REMOVED,
          payload: data.payload,
        })
        if (data.payload.userId === user?.id) {
          router.push('/')
        }
      },
      [BoardSettingsMessageType.UPDATE_MEMBER_ROLE]: data => {
        dispatch({
          type: BoardSettingsMessageType.UPDATE_MEMBER_ROLE,
          payload: data.payload,
        })
        if (data.payload.userId === user?.id) {
          fetchBoards(true)
        }
      },
      // The board is gone; anyone still on it has to leave. The deleter routes
      // itself (to /me) and is skipped here so the two don't fight.
      [BoardSettingsMessageType.BOARD_DELETED]: data => {
        fetchBoards(true)
        if (data.payload?.deletedBy !== user?.id) {
          router.push('/')
        }
      },
      [BoardSettingsMessageType.TRANSFER_BOARD]: data => {
        dispatch({
          type: BoardSettingsMessageType.TRANSFER_BOARD,
          payload: data.payload,
        })
        if (
          data.payload.previousOwnerId === user?.id ||
          data.payload.newOwnerId === user?.id
        ) {
          fetchBoards(true)
        }
      },
    }
    return h
  }, [dispatch, fetchBoards, user?.id, router])

  return handlers
}
