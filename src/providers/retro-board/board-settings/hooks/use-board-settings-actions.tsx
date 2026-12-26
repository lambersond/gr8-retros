import { useChannel } from 'ably/react'
import { BoardSettingsMessageType } from '../enums'
import { useBoardSettings } from './use-board-settings'
import { useBoardSettingsDispatcher } from './use-board-settings-dispatcher'
import { useBoardMemberships } from '@/providers/board-memberships'
import { boardApiPath } from '@/utils/board-url'
import { copyTextToClipboard } from '@/utils/copy-text-to-clipboard'
import type { BoardSettings } from '@/types'

export function useBoardSettingsActions() {
  const { boardId, id } = useBoardSettings()
  const { dispatch, openSidebar, closeSidebar } = useBoardSettingsDispatcher()
  const { ensureBoardInCache } = useBoardMemberships()
  const { publish } = useChannel({ channelName: boardId })

  function openSidebarWithSettings() {
    openSidebar()
  }

  function updateBoardSetting<T extends keyof BoardSettings>(
    key: T,
    value: BoardSettings[T],
  ) {
    return async function updateSetting() {
      const resp = await fetch(`/api/board-settings/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ [key]: value }),
      })

      if (!resp.ok) {
        throw new Error('Failed to update board setting')
      }

      const updatedSetting: BoardSettings = await resp.json()
      publish({
        data: {
          type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
          payload: updatedSetting,
        },
      })
    }
  }

  async function updateBoardName(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return

    const resp = await fetch(boardApiPath(boardId, 'name'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmed, settingsId: id }),
    })

    if (!resp.ok) {
      throw new Error('Failed to update board name')
    }

    const updated: { name: string } = await resp.json()
    publish({
      data: {
        type: BoardSettingsMessageType.UPDATE_BOARD_NAME,
        payload: { name: updated.name },
      },
    })
  }

  async function claimBoardSettings() {
    const resp = await fetch(`/api/board-settings/${id}/claim`, {
      method: 'PUT',
    })

    if (!resp.ok) {
      throw new Error('Failed to claim board settings')
    }

    const updatedSetting: BoardSettings = await resp.json()

    publish('claim-board', {
      type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
      payload: updatedSetting,
    })
    void ensureBoardInCache(boardId)
  }

  async function createInvitationLink() {
    const response = await fetch('/api/invite', {
      method: 'POST',
      body: JSON.stringify({ boardSettingsId: id }),
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Failed to create invitation link')
    }

    const invite: NonNullable<BoardSettings['invite']> = await response.json()
    copyTextToClipboard(`${globalThis.location.origin}/invite/${invite.token}`)
    dispatch({
      type: BoardSettingsMessageType.UPDATE_BOARD_SETTINGS,
      payload: { invite },
    })
    // Not the link itself, as everyone on the board gets this.
    publish({
      data: {
        type: BoardSettingsMessageType.CREATE_INVITATION_LINK,
      },
    })
  }

  async function revokeInvitationLink() {
    const resp = await fetch(`/api/board-settings/${id}/invite/revoke`, {
      method: 'DELETE',
      credentials: 'include',
    })

    if (!resp.ok) {
      throw new Error('Failed to revoke invitation link')
    }

    publish({
      data: {
        type: BoardSettingsMessageType.REVOKE_INVITATION_LINK,
      },
    })
  }

  return {
    openSidebar: openSidebarWithSettings,
    closeSidebar,
    updateBoardSetting,
    updateBoardName,
    claimBoardSettings,
    createInvitationLink,
    revokeInvitationLink,
    publish,
  }
}
