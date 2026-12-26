'use client'

import { useMemo, useRef } from 'react'
import { FacilitatorDiceContext } from './context'
import { DiceGameLog } from './dice-game-log'
import { DiceRollEffects } from './dice-roll-effects'
import { useDiceSession, useUndeliveredWrite } from './hooks'
import { useBoardId } from '@/hooks/use-board-id'
import { useLiveObjectsRoot } from '@/hooks/use-live-objects-root'
import { boardChannel } from '@/lib/channel-name'
import type { OpenPicker, WinnerEnd } from './types'

/**
 * The facilitator roll, shared through the board channel's LiveObjects so
 * every client (including one that refreshes mid-roll) sees the same roll.
 */
export function FacilitatorDiceProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { root } = useLiveObjectsRoot(boardChannel(useBoardId()))
  const sessionState = useDiceSession(root)
  const [undelivered, setUndelivered] = useUndeliveredWrite(
    sessionState.session,
  )
  const openPickerRef = useRef<OpenPicker>(undefined)
  const myWriteCountRef = useRef(0)
  const endingSessionRef = useRef<string>(undefined)
  const winnerEndRef = useRef<WinnerEnd>(undefined)

  const value = useMemo(
    () => ({
      ...sessionState,
      root,
      undelivered,
      setUndelivered,
      openPickerRef,
      myWriteCountRef,
      endingSessionRef,
      winnerEndRef,
    }),
    [sessionState, root, undelivered],
  )

  return (
    <FacilitatorDiceContext value={value}>
      {children}
      <DiceRollEffects />
      <DiceGameLog />
    </FacilitatorDiceContext>
  )
}
