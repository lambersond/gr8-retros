import { useEffect, useRef } from 'react'
import { describeDeletion } from './describe-deletion'
import { placeLastOnes } from './drop'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import { useBoardPermissions } from '@/providers/retro-board/board-settings'
import { useBoardCards } from '@/providers/retro-board/cards'
import type { CanvasNews } from './types'
import type { CanvasBoard, CanvasLayout, Places } from '@/utils/canvas/types'

/**
 * What not everyone can do with a note: only its writer can change what it says,
 * and only they and facilitators can delete it.
 */
export function useNoteRights({
  board,
  layout,
  tell,
  deleteNotes,
}: {
  board: CanvasBoard
  layout: CanvasLayout
  tell: (news: Omit<CanvasNews, 'id'>) => void
  /** `places` is where the last note of a group stays. */
  deleteNotes: (ids: string[], places: Places) => Promise<void>
}) {
  const { user } = useAuth()
  const canDeleteOthers = useBoardPermissions().user.hasFacilitator
  const { openModal } = useModals()
  const { cards } = useBoardCards()
  // Others go on while someone is asked if they are sure.
  const latestRef = useRef({ board, layout })
  useEffect(() => {
    latestRef.current = { board, layout }
  })
  const isOwn = (id: string) => cards[id]?.creatorId === user.id
  const canDelete = (id: string) => canDeleteOthers || isOwn(id)

  return {
    isOwn,
    canDelete,
    /** The note, if this person can change it now. If not, it says why. */
    findToEdit: (id: string) => {
      // A new one has to be saved first.
      if (!cards[id]) return
      if (isOwn(id)) return board.cards.find(card => card.id === id)
      tell({ text: 'Only the person who wrote a note can edit it.' })
    },
    /** Asks first, as there is no way back. */
    askToDelete: (ids: string[], onDeleted: () => void) => {
      const leavingIds = ids.filter(id => canDelete(id))
      if (leavingIds.length === 0) {
        tell({
          text: 'Only the person who wrote a note, or a facilitator, can delete it.',
        })
        return
      }
      const others = leavingIds.filter(id => !isOwn(id))
      // An anonymous one can be their own, from their phone.
      const isSure = others.every(id => !cards[id].isAnonymous)
      openModal('ConfirmModal', {
        ...describeDeletion({
          count: leavingIds.length,
          others: isSure ? others.length : 0,
          kept: ids.length - leavingIds.length,
        }),
        color: 'danger',
        confirmButtonText: 'Delete',
        isConfirmFocused: true,
        onConfirm: () => {
          const { board, layout } = latestRef.current
          const leaving = board.cards
            .filter(card => leavingIds.includes(card.id))
            .map(({ id, cardGroupId }) => ({
              cardId: id,
              fromGroupId: cardGroupId,
            }))
          void deleteNotes(leavingIds, placeLastOnes(board, layout, leaving))
          onDeleted()
        },
      })
    },
  }
}
