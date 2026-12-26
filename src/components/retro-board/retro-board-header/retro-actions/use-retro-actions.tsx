import { useCallback } from 'react'
import { useChannel } from 'ably/react'
import { useModals } from '@/hooks/use-modals'
import {
  BoardCardsInternalActionType,
  BoardCardsMessageType,
  BoardCardsSortOptions,
  BoardCardsFilterOptions,
  useBoardCardsDispatch,
} from '@/providers/retro-board/cards'
import { boardApiPath } from '@/utils/board-url'

export function useRetroActions(channelName: string) {
  const { openModal } = useModals()
  const dispatch = useBoardCardsDispatch()
  const { publish } = useChannel({ channelName })

  const handleSortCardsBy = useCallback(
    (sort: BoardCardsSortOptions) => {
      publish({
        data: { type: BoardCardsMessageType.SORT_CARDS, payload: { sort } },
      })
    },
    [publish],
  )

  const handleFilterCardsBy = useCallback(
    (filter: BoardCardsFilterOptions) => {
      dispatch({
        type: BoardCardsInternalActionType.FILTER_CARDS,
        filter,
      })
    },
    [dispatch],
  )

  const deleteThenBroadcast = useCallback(
    async (url: string, type: BoardCardsMessageType) => {
      try {
        const resp = await fetch(url, {
          method: 'DELETE',
          credentials: 'include',
        })
        if (!resp.ok) return

        publish({ data: { type } })
      } catch {
        console.error('Failed to delete cards')
      }
    },
    [publish],
  )

  const confirmAndRun = useCallback(
    (opts: {
      title: string
      message: string
      confirmButtonText: string
      onConfirm: () => void
    }) => {
      openModal('ConfirmModal', {
        title: opts.title,
        color: 'danger',
        message: opts.message,
        onConfirm: opts.onConfirm,
        confirmButtonText: opts.confirmButtonText,
      })
    },
    [openModal],
  )

  const handleClearBoard = useCallback(() => {
    confirmAndRun({
      title: 'Erase Board Items',
      message: 'Are you sure you want to remove all cards from this board?',
      confirmButtonText: 'Yes, clear board',
      onConfirm: () => {
        deleteThenBroadcast(
          boardApiPath(channelName, 'cards'),
          BoardCardsMessageType.DELETE_ALL_CARDS,
        )
      },
    })
  }, [channelName, confirmAndRun, deleteThenBroadcast])

  const handleClearCompleted = useCallback(() => {
    confirmAndRun({
      title: 'Clear Completed Items',
      message:
        'This will remove all cards marked discussed and cards with completed action items. Are you sure?',
      confirmButtonText: 'Yes, clear completed',
      onConfirm: () => {
        deleteThenBroadcast(
          boardApiPath(channelName, 'cards/completed'),
          BoardCardsMessageType.DELETE_COMPLETED_CARDS,
        )
      },
    })
  }, [channelName, confirmAndRun, deleteThenBroadcast])

  return {
    handleClearBoard,
    handleClearCompleted,
    handleSortCardsBy,
    handleFilterCardsBy,
  }
}
