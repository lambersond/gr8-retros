'use client'

import { Share2 } from 'lucide-react'
import { IconButton } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import {
  useBoardPermissions,
  useBoardSettings,
} from '@/providers/retro-board/board-settings'
import { boardPath } from '@/utils/board-url'
import { phoneNotesPath } from '@/utils/canvas/canvas-url'

export function BoardShareButton({
  id,
  buttonRef,
  onShowPhonePanel,
}: Readonly<{
  id: string
  buttonRef?: React.Ref<HTMLButtonElement>
  onShowPhonePanel: () => void
}>) {
  const { settings, invite, isCanvas, isCanvasLocked } = useBoardSettings()
  const { userPermissions } = useBoardPermissions()
  const { openModal } = useModals()

  const { enabled: isPrivate, subsettings } = settings.private
  const canShareInvite =
    isPrivate && !!invite?.token && userPermissions['private.copyLink']
  // Everyone on a canvas can get their own phone to add notes.
  const canAddFromPhone = isCanvas && !isCanvasLocked
  if (isPrivate && !canShareInvite && !canAddFromPhone) return

  const share = () => {
    const { origin } = globalThis.location
    openModal('ShareBoardModal', {
      boardUrl: `${origin}${boardPath(id)}`,
      inviteUrl: canShareInvite
        ? `${origin}/invite/${invite.token}`
        : undefined,
      isMembersOnly: isPrivate && !subsettings.openAccess.enabled,
      ...(canAddFromPhone && {
        phoneUrl: origin + phoneNotesPath(id),
        onShowPhonePanel,
      }),
    })
  }

  return (
    <div className='fixed top-3.5 right-16 z-50'>
      <IconButton
        ref={buttonRef}
        icon={Share2}
        tooltip={canAddFromPhone ? 'Share, or add notes from a phone' : 'Share'}
        intent='text-primary'
        size='xl'
        onClick={share}
      />
    </div>
  )
}
