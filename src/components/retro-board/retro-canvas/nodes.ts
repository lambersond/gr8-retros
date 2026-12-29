import { QUAD_CHARTS } from '@/constants/quad-charts'
import { cardsInGroup } from '@/utils/canvas/layout'
import { sortIntoQuadrants } from '@/utils/canvas/quad-chart'
import type {
  CanvasNode,
  CardNode,
  FrameNode,
  NoteLook,
  QuadrantNode,
} from './types'
import type {
  CanvasBoard,
  CanvasCard,
  CanvasLayout,
  Places,
  QuadChart,
  Rect,
} from '@/utils/canvas/types'

// Frames lie under cards, and what is in hand lies over everything.
const LAYER = { quadrant: -1, frame: 0, card: 1, active: 2 }

export const quadrantId = (quadrant: number) => `quadrant-${quadrant}`

/**
 * The board as React Flow nodes, in reading order, which is also the Tab order:
 * each group followed by its cards, then the loose cards from left to right. If
 * there is a chart, first each quadrant followed by those that are in it.
 * Every position is on the canvas. React Flow's `parentId`, which would make it
 * relative to the group, sends keyboard focus to the wrong place.
 */
export function toNodes(
  board: CanvasBoard,
  layout: CanvasLayout,
  /** Those of the chart, if there is one. */
  rects: Rect[],
  {
    getLook,
    pickedIds,
    showAuthor,
    isLocked,
    isTouch,
    savingIds,
  }: {
    getLook: (column: string, color?: string) => NoteLook
    pickedIds: string[]
    showAuthor: boolean
    isLocked: boolean
    isTouch: boolean
    savingIds: string[]
  },
): CanvasNode[] {
  // On a touch screen a swipe that starts on a note or a group has to move the
  // canvas, so they can only be dragged once a note has been picked. And while a
  // change to a group is being saved, its other cards may be about to leave it.
  const isDraggable = (cards: CanvasCard[], groupCards = cards) =>
    !isLocked &&
    !groupCards.some(card => savingIds.includes(card.id)) &&
    (!isTouch || cards.some(card => pickedIds.includes(card.id)))

  const { chart } = board
  const quadrants = sortIntoQuadrants(board)

  // Read out instead of what is on it.
  const describe = (card: CanvasCard, from?: string, groupLabel?: string) =>
    [
      card.content,
      showAuthor && `by ${card.createdBy}`,
      from && `from ${from}`,
      groupLabel !== undefined && `in ${groupLabel}`,
      chart && card.id in quadrants && `in ${chart.names[quadrants[card.id]]}`,
      (card.unsaved === 'failed' || card.hasFailedEdit) && 'not saved',
    ]
      .filter(Boolean)
      .join(', ')

  const toCard = (
    card: CanvasCard,
    groupCards = [card],
    groupLabel?: string,
  ): CardNode => {
    const { x, y, width, height } = layout[card.id]
    const isPicked = pickedIds.includes(card.id)
    const look = getLook(card.column, card.color)
    return {
      id: card.id,
      type: 'card',
      position: { x, y },
      width,
      height,
      zIndex: LAYER.card,
      draggable: !card.unsaved && isDraggable([card], groupCards),
      data: {
        card,
        look,
        showAuthor,
        isPicked,
        isTarget: false,
      },
      ariaRole: isLocked ? 'group' : 'checkbox',
      ariaLabel: describe(card, look.from, groupLabel),
      domAttributes: isLocked ? {} : { 'aria-checked': isPicked },
    }
  }

  const toFrame = (group: CanvasBoard['groups'][number]): CanvasNode[] => {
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
      draggable: isDraggable(cards),
      data: {
        label: group.label,
        count: cards.length,
        isLocked,
        isTarget: false,
      },
    }
    return [frame, ...cards.map(card => toCard(card, cards, group.label))]
  }
  const loose = board.cards
    .filter(card => !card.cardGroupId)
    .toSorted(
      (a, b) =>
        layout[a.id].x - layout[b.id].x || layout[a.id].y - layout[b.id].y,
    )
  const itemsIn = (quadrant?: number) => {
    const isIn = (id: string) => quadrants[id] === quadrant
    return [
      ...board.groups
        .filter(group => isIn(group.id))
        .flatMap(group => toFrame(group)),
      ...loose.filter(card => isIn(card.id)).map(card => toCard(card)),
    ]
  }

  const toQuadrant = (
    { template, names }: QuadChart,
    { x, y, width, height }: Rect,
    quadrant: number,
  ): QuadrantNode => {
    const name = names[quadrant]
    const usual = QUAD_CHARTS.find(other => other.template === template)
      ?.quadrants[quadrant]
    return {
      id: quadrantId(quadrant),
      type: 'quadrant',
      position: { x, y },
      width,
      height,
      zIndex: LAYER.quadrant,
      // The canvas can be moved by it, and notes added on it.
      style: { pointerEvents: 'none' },
      focusable: false,
      draggable: false,
      data: {
        template,
        quadrant,
        name,
        hint: usual?.name === name ? usual.hint : undefined,
        count: board.cards.filter(({ id }) => quadrants[id] === quadrant)
          .length,
        isLocked,
        isTarget: false,
      },
      ariaRole: 'group',
      ariaLabel: name,
    }
  }

  const nodes = [
    ...(chart
      ? rects.flatMap((rect, quadrant) => [
          toQuadrant(chart, rect, quadrant),
          ...itemsIn(quadrant),
        ])
      : []),
    ...itemsIn(),
  ]
  // Or React Flow measures each one again whenever it changes. It can miss one if
  // that happens twice in a row, and then it doesn't fit the view any more.
  return nodes.map(node => ({
    ...node,
    measured: { width: node.width, height: node.height },
  }))
}

/**
 * Lays what only this person sees over the shared board: what they are holding,
 * or have dropped and is still being saved, and what it would be dropped on. A
 * group takes its cards along. What is held stays draggable whatever others do:
 * a drag that can't go on would never end on a touch screen.
 */
export function withLocalState(
  nodes: CanvasNode[],
  moved: Places,
  heldId?: string,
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
      draggable: node.draggable || node.id === heldId,
      zIndex: shift && node.type === 'card' ? LAYER.active : node.zIndex,
      data: { ...node.data, isTarget: node.id === targetId },
    } as CanvasNode
  })
}
