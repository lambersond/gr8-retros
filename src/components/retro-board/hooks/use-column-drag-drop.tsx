'use client'

import { useCallback, useRef, useState } from 'react'
import { useChannel } from 'ably/react'
import { placeBelow } from './place-below'
import { GuidedPhase } from '@/enums'
import { useModals } from '@/hooks/use-modals'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import {
  BoardCardsMessageType,
  useBoardCards,
  useBoardCardsDispatch,
  useGroupActions,
} from '@/providers/retro-board/cards'
import { useBoardControlsState } from '@/providers/retro-board/controls'
import { updateCardPosition } from '@/server/card/card-service'
import { editCardGroup } from '@/server/card-group/card-group-service'
import { reportIssue } from '@/utils/telemetry'
import type { ColumnPlace } from './types'

type DropZone =
  { type: 'insert'; index: number } | { type: 'merge'; targetId: string }

export type DropState =
  | { type: 'insert'; colId: string; index: number }
  | { type: 'merge'; colId: string; targetId: string }
  | null

interface CachedItemRect {
  id: string
  top: number
  bottom: number
  height: number
}

function snapshotItemRects(bodyEl: HTMLElement) {
  const elements = bodyEl.querySelectorAll<HTMLElement>('[data-id]')
  const rects: CachedItemRect[] = []
  let draggingFullIndex = -1
  let fullIndex = 0

  for (const el of elements) {
    if (el.classList.contains('dragging')) {
      draggingFullIndex = fullIndex
    } else {
      const r = el.getBoundingClientRect()
      rects.push({
        id: el.dataset.id!,
        top: r.top,
        bottom: r.bottom,
        height: r.height,
      })
    }
    fullIndex++
  }

  return { rects, draggingFullIndex }
}

/**
 * Maps an index in the non-dragging rects array back to the
 * corresponding index in the full items array (which includes
 * the dragging element the rects array skips).
 */
function toFullIndex(
  nonDraggingIndex: number,
  draggingFullIndex: number,
): number {
  if (draggingFullIndex === -1) return nonDraggingIndex
  return nonDraggingIndex >= draggingFullIndex
    ? nonDraggingIndex + 1
    : nonDraggingIndex
}

function getDropZoneFromRects(
  clientY: number,
  rects: CachedItemRect[],
): DropZone {
  for (const [i, r] of rects.entries()) {
    if (clientY < r.top) return { type: 'insert', index: i }
    if (clientY > r.bottom) continue

    const rel = (clientY - r.top) / r.height

    if (rel < 0.28) return { type: 'insert', index: i }
    if (rel <= 0.72) return { type: 'merge', targetId: r.id }
    return { type: 'insert', index: i + 1 }
  }

  return { type: 'insert', index: rects.length }
}

function mergeZoneToInsertIndex(
  rects: CachedItemRect[],
  targetId: string,
): number {
  const idx = rects.findIndex(r => r.id === targetId)
  return idx === -1 ? rects.length : idx + 1
}

function isDropStateEqual(
  prev: DropState | undefined,
  next: DropState,
): boolean {
  if (!prev || !next) return !prev && !next
  if (prev.type !== next.type || prev.colId !== next.colId) return false
  if (next.type === 'insert') {
    return (prev as Extract<DropState, { type: 'insert' }>).index === next.index
  }
  return (
    (prev as Extract<DropState, { type: 'merge' }>).targetId === next.targetId
  )
}

export function useColumnDragDrop(columnType: string) {
  const { publish } = useChannel()
  const dispatch = useBoardCardsDispatch()
  const boardCards = useBoardCards()

  const { openModal } = useModals()
  const { settings } = useBoardSettings()
  const isGuidedGroup = useBoardControlsState(
    s =>
      !!s.boardControls.guided?.isActive &&
      s.boardControls.guided.phase === GuidedPhase.GROUP,
  )
  // The guided Group phase forces grouping on regardless of the board setting,
  // mirroring how the guided Vote phase forces voting on.
  const groupingEnabled =
    settings.dragAndDrop.subsettings.grouping.enabled || isGuidedGroup
  const aiNamingEnabled = settings.dragAndDrop.subsettings.aiNaming.enabled
  const { problem, groupCards, joinGroup, leaveGroup, mergeGroups } =
    useGroupActions()
  const [dropState, setDropState] = useState<DropState>()
  const bodyRef = useRef<HTMLDivElement | null>(null)

  // --- Drag event handlers ---

  const handleDragStart = useCallback((e: React.DragEvent) => {
    const target = e.currentTarget as HTMLElement
    const id = target.dataset.id
    const kind = target.dataset.kind ?? 'card'
    if (!id) return

    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', JSON.stringify({ id, kind }))

    requestAnimationFrame(() => {
      target.classList.add('dragging')
      target.style.opacity = '0.25'
    })
  }, [])

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    const target = e.currentTarget as HTMLElement
    target.classList.remove('dragging')
    target.style.opacity = ''
    setDropState(undefined)
  }, [])

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      const body = bodyRef.current
      if (!body) return

      const { rects, draggingFullIndex } = snapshotItemRects(body)
      const rawZone = getDropZoneFromRects(e.clientY, rects)
      const zone: DropZone =
        !groupingEnabled && rawZone.type === 'merge'
          ? {
              type: 'insert',
              index: mergeZoneToInsertIndex(rects, rawZone.targetId),
            }
          : rawZone

      const next: DropState =
        zone.type === 'insert'
          ? {
              type: 'insert',
              colId: columnType,
              index: toFullIndex(zone.index, draggingFullIndex),
            }
          : { type: 'merge', colId: columnType, targetId: zone.targetId }

      setDropState(prev => (isDropStateEqual(prev, next) ? prev : next))
    },
    [columnType, groupingEnabled],
  )

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      const col = e.currentTarget as HTMLElement
      if (!col.contains(e.relatedTarget as Node)) {
        setDropState(prev => (prev?.colId === columnType ? undefined : prev))
      }
    },
    [columnType],
  )

  // --- Grouping ---

  // Without AI naming, a name is asked for first. The pop-up stays open, with
  // what was typed, if the group can't be saved.
  const saveWithLabel = (
    saveGroup: (label?: string) => ReturnType<typeof groupCards>,
  ) => {
    if (aiNamingEnabled) return saveGroup()

    openModal('CreateCardGroupModal', {
      onSubmit: async (label: string) => {
        if ((await saveGroup(label)) === 'failed') {
          throw new Error('The group was not saved')
        }
      },
    })
  }

  const handleMergeCard = (
    cardId: string,
    targetId: string,
    fromGroupId?: string,
  ) => {
    if (boardCards.groups[targetId]) {
      return joinGroup({ cardId, cardGroupId: targetId, fromGroupId })
    }

    const position = boardCards.cards[targetId]?.position ?? 0
    return saveWithLabel(label =>
      groupCards({
        cardId,
        targetCardId: targetId,
        fromGroupId,
        column: columnType,
        position,
        label,
      }),
    )
  }

  const handleMergeGroup = async (groupId: string, targetId: string) => {
    if (boardCards.groups[targetId]) {
      return saveWithLabel(label =>
        mergeGroups({ sourceGroupId: groupId, targetGroupId: targetId, label }),
      )
    }

    // The group takes the card in, and its place.
    const position = boardCards.cards[targetId]?.position ?? 0
    const outcome = await joinGroup({ cardId: targetId, cardGroupId: groupId })
    if (outcome === 'saved') await moveGroup(groupId, position)
  }

  // --- Drop ---

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDropState(undefined)

    let dragData: Pick<ColumnPlace, 'id' | 'kind'> & { fromGroupId?: string }
    try {
      dragData = JSON.parse(e.dataTransfer.getData('text/plain'))
    } catch {
      return
    }

    const { id: dragId, kind: dragKind, fromGroupId } = dragData
    const body = bodyRef.current
    const { rects, draggingFullIndex } = body
      ? snapshotItemRects(body)
      : { rects: [] as CachedItemRect[], draggingFullIndex: -1 }
    const rawZone =
      rects.length > 0
        ? getDropZoneFromRects(e.clientY, rects)
        : { type: 'insert' as const, index: 0 }

    if (rawZone.type === 'merge' && groupingEnabled) {
      const { targetId } = rawZone
      // Dropped on itself, or back on the group it came from.
      if (dragId === targetId || fromGroupId === targetId) return
      await (dragKind === 'card'
        ? handleMergeCard(dragId, targetId, fromGroupId)
        : handleMergeGroup(dragId, targetId))
    } else {
      const index =
        rawZone.type === 'insert'
          ? rawZone.index
          : mergeZoneToInsertIndex(rects, rawZone.targetId)
      if (index === draggingFullIndex) return
      if (fromGroupId) {
        const outcome = await leaveGroup({ cardId: dragId, fromGroupId })
        if (outcome !== 'saved') return
      }
      const item = { kind: dragKind, id: dragId }
      const aboveId = rects[index - 1]?.id
      const [{ position }, ...others] = placeBelow(
        aboveId,
        item,
        columnType,
        boardCards,
      )
      // Each by itself: what should make room can be gone by now.
      const saves = await Promise.allSettled([
        (dragKind === 'card' ? moveCard : moveGroup)(dragId, position),
        ...others.map(other => makeRoom(other)),
      ])
      if (saves.some(({ status }) => status === 'rejected')) {
        reportIssue('save_failed', { source: 'Drag' })
      }
    }
  }

  // Without the column: someone can have moved it to another one by now.
  const makeRoom = async ({ kind, id, position }: ColumnPlace) => {
    const patch = { position }
    if (kind === 'card') {
      const type = BoardCardsMessageType.UPDATE_CARD
      dispatch({ type, cardId: id, patch })
      await updateCardPosition({ cardId: id, position })
      publish({ data: { type, payload: { cardId: id, patch } } })
    } else {
      const type = BoardCardsMessageType.UPDATE_CARD_GROUP
      dispatch({ type, groupId: id, patch })
      await editCardGroup({ cardGroupId: id, position })
      publish({ data: { type, payload: { groupId: id, patch } } })
    }
  }

  const moveCard = async (cardId: string, position: number) => {
    const place = { cardId, position, column: columnType }
    dispatch({ type: BoardCardsMessageType.UPDATE_CARD_POSITION, ...place })
    await updateCardPosition(place)
    publish({
      data: {
        type: BoardCardsMessageType.UPDATE_CARD_POSITION,
        payload: place,
      },
    })
  }

  const moveGroup = async (groupId: string, position: number) => {
    const place = { groupId, position, column: columnType }
    dispatch({ type: BoardCardsMessageType.UPDATE_GROUP_POSITION, ...place })
    await editCardGroup({ cardGroupId: groupId, position, column: columnType })
    publish({
      data: {
        type: BoardCardsMessageType.UPDATE_GROUP_POSITION,
        payload: place,
      },
    })
  }

  // The × on a grouped card: the same as dragging it out, minus the drop, so
  // the card goes back to the column it came from.
  const handleRemoveFromGroup = (groupId: string, cardId: string) =>
    void leaveGroup({ cardId, fromGroupId: groupId })

  return {
    dropState,
    problem,
    bodyRef,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleRemoveFromGroup,
  }
}
