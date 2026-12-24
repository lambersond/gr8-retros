import { cardsInGroup } from './layout'
import type {
  CanvasBoard,
  CanvasCard,
  CanvasLayout,
  CanvasNode,
  CardNode,
  FrameNode,
  Positions,
} from './types'
import type { ColumnInfo } from '@/components/column-badge'

// Frames lie under cards, and what is in hand lies over everything.
const LAYER = { frame: 0, card: 1, active: 2 }

// For cards whose column has since been removed.
const NO_COLUMN: ColumnInfo = {
  label: 'Removed column',
  emoji: undefined,
  titleBg: 'var(--color-tertiary)',
  titleText: 'var(--color-text-secondary)',
}

/**
 * The board as React Flow nodes, in reading order, which is also the Tab order:
 * each group followed by its cards, then the loose cards from left to right.
 * Every position is on the canvas. React Flow's `parentId`, which would make it
 * relative to the group, sends keyboard focus to the wrong place.
 */
export function toNodes(
  board: CanvasBoard,
  layout: CanvasLayout,
  {
    columnMap,
    pickedIds,
    showAuthor,
    isDraggable,
  }: {
    columnMap: Record<string, ColumnInfo>
    pickedIds: string[]
    showAuthor: boolean
    isDraggable: (cardId: string) => boolean
  },
): CanvasNode[] {
  const toCard = (card: CanvasCard, groupLabel?: string): CardNode => {
    const { x, y, width, height } = layout[card.id]
    const look = columnMap[card.column] ?? NO_COLUMN
    const isPicked = pickedIds.includes(card.id)
    return {
      id: card.id,
      type: 'card',
      position: { x, y },
      width,
      height,
      zIndex: LAYER.card,
      draggable: isDraggable(card.id),
      data: { card, look, showAuthor, isPicked, isTarget: false },
      ariaRole: 'checkbox',
      ariaLabel: `${card.content}, from ${look.label}${groupLabel === undefined ? '' : `, in ${groupLabel}`}`,
      domAttributes: { 'aria-checked': isPicked },
    }
  }

  const frames = board.groups.flatMap((group): CanvasNode[] => {
    const { x, y, width, height } = layout[group.id]
    const cards = cardsInGroup(board.cards, group.id)
    const frame: FrameNode = {
      id: group.id,
      type: 'frame',
      position: { x, y },
      width,
      height,
      zIndex: LAYER.frame,
      focusable: false,
      data: { label: group.label, count: cards.length, isTarget: false },
    }
    return [frame, ...cards.map(card => toCard(card, group.label))]
  })
  const loose = board.cards
    .filter(card => !card.cardGroupId)
    .toSorted(
      (a, b) =>
        layout[a.id].x - layout[b.id].x || layout[a.id].y - layout[b.id].y,
    )
  return [...frames, ...loose.map(card => toCard(card))]
}

/**
 * Lays what only this person sees over the shared board: what they are holding,
 * or have dropped and is still being saved, and what it would be dropped on. A
 * group takes its cards along.
 */
export function withLocalState(
  nodes: CanvasNode[],
  moved: Positions,
  targetId?: string,
): CanvasNode[] {
  const shifts = new Map(
    nodes.flatMap(({ id, position }) => {
      const to = moved[id]
      return to ? [[id, { x: to.x - position.x, y: to.y - position.y }]] : []
    }),
  )
  if (shifts.size === 0 && !targetId) return nodes

  return nodes.map(node => {
    const groupId =
      node.type === 'card' ? node.data.card.cardGroupId : undefined
    const shift = shifts.get(node.id) ?? shifts.get(groupId ?? '')
    if (!shift && node.id !== targetId) return node
    const { x, y } = node.position
    return {
      ...node,
      position: shift ? { x: x + shift.x, y: y + shift.y } : node.position,
      zIndex: shift && node.type === 'card' ? LAYER.active : node.zIndex,
      data: { ...node.data, isTarget: node.id === targetId },
    } as CanvasNode
  })
}
