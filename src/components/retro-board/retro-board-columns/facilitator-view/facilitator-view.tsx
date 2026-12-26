'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useChannel } from 'ably/react'
import clsx from 'clsx'
import {
  CircleCheckBig,
  MessageSquare,
  MessageSquareWarning,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { PRIMARY_ACTION, SECONDARY_ACTION } from './constants'
import { DiscussionWrapUp } from './discussion-wrap-up'
import { ExitingOverlay } from './exiting-overlay'
import { StackPeekLayers } from './stack-peek-layers'
import { TopCard } from './top-card'
import { usePreviousItem } from './use-previous-item'
import {
  getCardIdsToReopen,
  getDiscussion,
  getItemCards,
  getItemId,
  isItemDiscussed,
} from './utils'
import { useColumnMap } from '@/components/column-badge'
import { useAuth } from '@/hooks/use-auth'
import { useBoardId } from '@/hooks/use-board-id'
import { useModals } from '@/hooks/use-modals'
import { useCommentsSidebarActions } from '@/providers/comments-sidebar'
import { useBoardMembers } from '@/providers/retro-board/board-settings'
import {
  useBoardCards,
  useSetDiscussed,
  BoardCardsMessageType,
} from '@/providers/retro-board/cards'
import {
  useBoardControlsActions,
  useBoardControlsState,
} from '@/providers/retro-board/controls'
import { boardApiPath } from '@/utils/board-url'
import { isRepeatClick } from '@/utils/is-repeat-click'
import { saveJson } from '@/utils/save-json'
import type { FacilitatorItem } from './types'

export function FacilitatorView() {
  const { user } = useAuth()
  const boardCards = useBoardCards()
  const columnMap = useColumnMap()
  const id = useBoardId()
  const { publish } = useChannel(id)
  const setDiscussed = useSetDiscussed()
  const { openModal } = useModals()
  const { openSidebar, openGroupSidebar } = useCommentsSidebarActions()
  const boardMembers = useBoardMembers()
  const assignableUsers = useMemo(
    () => boardMembers.map(member => member.user),
    [boardMembers],
  )
  const [exitingItem, setExitingItem] = useState<FacilitatorItem>()
  const discussionState = useBoardControlsState(
    s => s.boardControls.facilitatorMode,
  )
  const { skippedIds = [], addedIds = [] } = discussionState
  const updateBoardControls = useBoardControlsActions(
    a => a.updateBoardControls,
  )
  const prevTopIdRef = useRef<string | undefined>(undefined)

  // Skipped items leave the queue entirely; once every item has been skipped (or
  // discussed) the wrap-up is shown.
  const { agenda, queue } = useMemo(
    () => getDiscussion(boardCards, discussionState),
    [boardCards, discussionState],
  )

  const topItem = queue[0]
  const topId = topItem ? getItemId(topItem) : undefined
  const remainingCount = Math.max(0, queue.length - 1)
  const previousItem = usePreviousItem(agenda, queue)
  // Per item, the cards this tab's Mark Discussed marked.
  const finishedIdsRef = useRef(new Map<string, string[]>())

  // Detect when the top card is discussed for exit animation
  useEffect(() => {
    const prevId = prevTopIdRef.current

    if (prevId && prevId !== topId) {
      const prevItem = agenda.find(item => getItemId(item) === prevId)
      if (prevItem && isItemDiscussed(prevItem, boardCards.cards)) {
        const exitId = getItemId(prevItem)
        setExitingItem(prevItem)
        setTimeout(() => {
          setExitingItem(prev =>
            prev && getItemId(prev) === exitId ? undefined : prev,
          )
        }, 500)
      }
    }

    prevTopIdRef.current = topId
  }, [topId, agenda, boardCards.cards])

  // Each new top item (discussed, skipped, or re-sorted to the front) starts
  // at its beginning instead of inheriting how far down the facilitator had
  // scrolled through the previous one. A layout effect so that stale offset is
  // never painted.
  const scrollRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [topId])

  const handleMarkDiscussed = useCallback(
    (event: React.MouseEvent) => {
      if (!topItem || isRepeatClick(event)) return
      const undiscussedIds = getItemCards(topItem, boardCards.cards)
        .filter(card => !card.isDiscussed)
        .map(card => card.id)
      finishedIdsRef.current.set(getItemId(topItem), undiscussedIds)
      setDiscussed(undiscussedIds, true)
    },
    [topItem, boardCards.cards, setDiscussed],
  )

  const handleAddActionItem = useCallback(() => {
    if (!topItem) return

    const sharedSubmit =
      (targetCardId: string) =>
      async (data: { content: string; assignedToId?: string }) => {
        const newActionItem = await saveJson(
          boardApiPath(id, `card/${targetCardId}/action-item`),
          'POST',
          data,
        )
        publish({
          data: {
            type: BoardCardsMessageType.ADD_ACTION_ITEM,
            payload: { cardId: targetCardId, actionItem: newActionItem },
          },
        })
      }

    if (topItem.kind === 'card') {
      openModal('UpsertActionItemModal', {
        assignableUsers,
        title: 'Add Action Item',
        placeholder: 'Hupperduke will email client getting clarity on...',
        onSubmit: sharedSubmit(topItem.data.id),
      })
      return
    }

    const groupCards = topItem.data.cardIds
      .map(cardId => boardCards.cards[cardId])
      .filter(Boolean)
    const cardOptions = groupCards.map(card => ({
      id: card.id,
      label: card.content,
    }))

    openModal('UpsertActionItemModal', {
      assignableUsers,
      title: 'Add Action Item',
      placeholder: 'Hupperduke will email client getting clarity on...',
      cardOptions,
      cardSelectionLabel: 'Assign to card',
      // The form doesn't submit until a card is picked.
      onSubmit: ({ content, assignedToId, cardId = '' }) =>
        sharedSubmit(cardId)({ content, assignedToId }),
    })
  }, [topItem, openModal, assignableUsers, id, publish, boardCards.cards])

  const handleViewComments = useCallback(() => {
    if (!topItem) return
    if (topItem.kind === 'card') {
      openSidebar(topItem.data.id, id)
    } else {
      openGroupSidebar(topItem.data.id, id)
    }
  }, [topItem, openSidebar, openGroupSidebar, id])

  const handleSkip = () => {
    if (!topItem) return
    const itemId = getItemId(topItem)
    updateBoardControls({
      facilitatorMode: {
        isActive: true,
        skippedIds: [...skippedIds.filter(id => id !== itemId), itemId],
        addedIds,
      },
    })
  }

  // Puts the item in front for everyone, even if votes or comments have changed
  // the order since, or the filter leaves it out.
  const bringToFront = (item: FacilitatorItem) => {
    const itemId = getItemId(item)
    updateBoardControls({
      facilitatorMode: {
        isActive: true,
        skippedIds: skippedIds.filter(id => id !== itemId),
        returnedId: itemId,
        addedIds: [...addedIds.filter(id => id !== itemId), itemId],
      },
    })
  }

  // Undoes whatever took the item out of the queue.
  const handleBack = (event: React.MouseEvent) => {
    if (!previousItem || isRepeatClick(event)) return
    const itemId = getItemId(previousItem)
    const finishedIds = finishedIdsRef.current.get(itemId) ?? []
    finishedIdsRef.current.delete(itemId)

    bringToFront(previousItem)
    setDiscussed(
      getCardIdsToReopen(previousItem, finishedIds, boardCards.cards),
      false,
    )
  }

  // Disabled rather than hidden with nothing to go back to, so the other
  // buttons don't move under the pointer after the first card.
  const backButton = (
    <button
      type='button'
      onClick={handleBack}
      disabled={!previousItem}
      title='Go back to the previous card'
      className={SECONDARY_ACTION}
    >
      <SkipBack className='size-3.5' />
      Back
    </button>
  )

  return (
    // Scrolls on its own (the page is locked to the viewport) so a large group
    // can be read to its last card. The stable gutter keeps the stack centered
    // and still when the scrollbar comes and goes (e.g. a tall exiting item
    // briefly overhanging a shorter next one). The top scroll padding (the
    // action bar's height, even when its buttons wrap to two rows, or three on
    // phones) scrolls keyboard focus out from under the sticky bar instead of
    // hiding it there.
    // The bottom padding lets the last card scroll clear of the facilitator
    // remote, which floats over the bottom-right corner by default.
    <div
      ref={scrollRef}
      className='flex-1 min-h-0 overflow-x-hidden overflow-y-auto scrollbar-thin scrollbar-thumb-rounded scrollbar-thumb-gray-700/10 scrollbar-track-transparent scrollbar-gutter-both scroll-pt-40 sm:scroll-pt-28 flex flex-col items-center justify-start px-3 pb-32 lg:pb-44'
    >
      {topItem && (
        // Sticky so the actions stay reachable mid-way through a tall group.
        // The opaque page background (what's behind the view) lets cards
        // scroll under it cleanly; -mx-3 stretches it edge to edge so card
        // shadows can't peek past its sides. z-2 sits above the exiting
        // overlay but below the sidebars' click-away backdrops (z-10).
        <div className='sticky top-0 z-2 self-stretch -mx-3 px-3 pt-6 pb-3 bg-page'>
          <div
            role='group'
            aria-label='Discussion actions'
            className='max-w-2xl mx-auto flex items-center justify-center gap-2 flex-wrap'
          >
            {/* The way on to the next card, so it leads the bar as the one
                filled, larger button; the rest stay secondary. */}
            <button
              type='button'
              onClick={handleMarkDiscussed}
              title='Mark discussed and move to the next card'
              className={PRIMARY_ACTION}
            >
              <CircleCheckBig className='size-4' />
              Mark Discussed
            </button>
            <button
              type='button'
              onClick={handleAddActionItem}
              className={SECONDARY_ACTION}
            >
              <MessageSquareWarning className='size-3.5' />
              Add Action Item
            </button>
            <button
              type='button'
              onClick={handleViewComments}
              className={SECONDARY_ACTION}
            >
              <MessageSquare className='size-3.5' />
              View Comments
            </button>
            {backButton}
            <button
              type='button'
              onClick={handleSkip}
              className={SECONDARY_ACTION}
            >
              <SkipForward className='size-3.5' />
              Skip
            </button>
          </div>
        </div>
      )}
      {/* The exiting overlay is pinned to this box's top, i.e. right where the
          outgoing item sat under the action bar. With no action bar (the last
          item leaving, or all done) the margin stands in for its top spacing.
          It grows on big screens, where the whole team may be reading it, but
          only as far as the open comments sidebar leaves room for. As a
          size container it lets the card text grow with it, which the same
          cards never do in a (much narrower) board column. */}
      <div
        className={clsx(
          '@container w-full max-w-lg 2xl:max-w-3xl relative',
          !topItem && 'mt-6',
        )}
      >
        {exitingItem && getItemId(exitingItem) !== topId && (
          <ExitingOverlay
            key={getItemId(exitingItem)}
            item={exitingItem}
            currentUserId={user?.id}
            columnMap={columnMap}
          />
        )}
        {topItem && (
          <>
            <TopCard
              key={getItemId(topItem)}
              item={topItem}
              currentUserId={user?.id}
              columnMap={columnMap}
            />
            <StackPeekLayers count={remainingCount} />
            {remainingCount > 0 && (
              <p className='text-center text-sm text-text-secondary mt-4'>
                {remainingCount} more to discuss
              </p>
            )}
          </>
        )}
        {!topItem && !exitingItem && (
          <DiscussionWrapUp skippedIds={skippedIds} onDiscuss={bringToFront}>
            {backButton}
          </DiscussionWrapUp>
        )}
      </div>
    </div>
  )
}
