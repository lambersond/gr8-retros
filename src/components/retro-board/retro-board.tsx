'use client'

import { useEffect, useRef, useState } from 'react'
import Cookies from 'js-cookie'
import { useSearchParams } from 'next/navigation'
import { FacilitatorRemote } from '../board-controls'
import { BoardSettingsSidebar } from '../board-settings-sidebar'
import { CommentsSidebar } from '../comments-sidebar'
import { SideEffectsHandler } from '../side-effects-handler'
import { SignInGate } from '../signin-gate'
import { BoardShareButton } from './board-share-button'
import { BoardView } from './board-view'
import { useWasShown } from './hooks/use-was-shown'
import { RetroBoardHeader } from './retro-board-header'
import { RetroBoardProviders } from './retro-board-providers'
import { COOKIE_KEY_RETRO_TIPS_ACK } from '@/constants/cookies'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import { boardChannel } from '@/lib/channel-name'
import { AblyChannelProvider } from '@/providers/ably'
import type { Board } from '@/types'

export function RetroBoard({
  board,
  mayBeGuided,
}: Readonly<{ board: Board; mayBeGuided: boolean }>) {
  const { status } = useAuth()
  const { openModal } = useModals()
  const searchParams = useSearchParams()
  const isGuest = searchParams.get('guest') === 'true'
  const [continueAnyway, setContinueAnyway] = useState(isGuest)
  const [canvasActions, setCanvasActions] = useState<HTMLElement | null>()
  const [hasPhonePanel, setHasPhonePanel] = useState(false)
  const shareButtonRef = useRef<HTMLButtonElement>(null)

  const guestAccessEnabled =
    !board.settings.isPrivate || board.settings.privateOpenAccess
  // "Allow Direct Guest Access" drops unauthenticated visitors straight into a
  // guest-accessible board, skipping the sign-in gate entirely (handy on slow
  // connections). The board is already served to guests when guest access is on.
  const allowDirectGuestAccess =
    guestAccessEnabled && board.settings.privateDirectGuestAccess

  const shouldShowGate =
    status === 'unauthenticated' && !continueAnyway && !allowDirectGuestAccess
  const [hasWaited] = useState(shouldShowGate)
  const wasShown = useWasShown(board)

  // Show the retro tips at most once per mount, and never once acknowledged
  // (the cookie is set on close for everyone). The ref guard keeps incidental
  // re-renders — session refetch, window focus — from re-opening it.
  const hasPromptedTipsRef = useRef(false)
  useEffect(() => {
    if (shouldShowGate) return
    if (hasPromptedTipsRef.current) return
    if (Cookies.get(COOKIE_KEY_RETRO_TIPS_ACK)) return
    hasPromptedTipsRef.current = true
    openModal('GoodRetroModal', {})
  }, [shouldShowGate, openModal])

  if (shouldShowGate) {
    return (
      <SignInGate
        isPrivate={board.settings.isPrivate}
        guestAccessEnabled={guestAccessEnabled}
        onContinueAsGuest={() => setContinueAnyway(true)}
      />
    )
  }

  return (
    <AblyChannelProvider channel={boardChannel(board.id)}>
      <RetroBoardProviders
        board={board}
        mayBeGuided={mayBeGuided}
        mayBeOld={hasWaited || wasShown}
      >
        <BoardShareButton
          id={board.id}
          buttonRef={shareButtonRef}
          onShowPhonePanel={() => setHasPhonePanel(true)}
        />
        <RetroBoardHeader id={board.id} canvasActionsRef={setCanvasActions} />
        <BoardView
          actionsSlot={canvasActions}
          hasPhonePanel={hasPhonePanel}
          onClosePhonePanel={() => {
            setHasPhonePanel(false)
            shareButtonRef.current?.focus()
          }}
        />
        <FacilitatorRemote />
        <CommentsSidebar />
        <SideEffectsHandler />
        <BoardSettingsSidebar />
      </RetroBoardProviders>
    </AblyChannelProvider>
  )
}
