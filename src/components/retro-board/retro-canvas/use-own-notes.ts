import { useEffect, useRef } from 'react'
import { describeDeletion } from './describe-deletion'
import { placeLastOnes } from './drop'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import { useBoardCards } from '@/providers/retro-board/cards'
import type { CanvasNews } from './types'
import type { CanvasBoard, CanvasLayout, Places } from '@/utils/canvas/types'

/** What only its writer can do with a note: change what it says and delete it. */
export function useOwnNotes({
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
  const { openModal } = useModals()
  const { cards } = useBoardCards()
  // Others go on while someone is asked if they are sure.
  const latestRef = useRef({ board, layout })
  useEffect(() => {
    latestRef.current = { board, layout }
  })
  const isOwn = (id: string) => cards[id]?.creatorId === user.id

  return {
    isOwn,
    /** The note, if this person can change it now. If not, it says why. */
    findToEdit: (id: string) => {
      // A new one has to be saved first.
      if (!cards[id]) return
      if (isOwn(id)) return board.cards.find(card => card.id === id)
      tell({ text: 'Only the person who wrote a note can edit it.' })
    },
    /** Asks first, as there is no way back. */
    askToDelete: (ids: string[], onDeleted: () => void) => {
      const ownIds = ids.filter(id => isOwn(id))
      if (ownIds.length === 0) {
        tell({ text: 'Only the person who wrote a note can delete it.' })
        return
      }
      openModal('ConfirmModal', {
        ...describeDeletion(ownIds.length, ids.length - ownIds.length),
        color: 'danger',
        confirmButtonText: 'Delete',
        isConfirmFocused: true,
        onConfirm: () => {
          const { board, layout } = latestRef.current
          const leaving = board.cards
            .filter(card => ownIds.includes(card.id))
            .map(({ id, cardGroupId }) => ({
              cardId: id,
              fromGroupId: cardGroupId,
            }))
          void deleteNotes(ownIds, placeLastOnes(board, layout, leaving))
          onDeleted()
        },
      })
    },
  }
}
