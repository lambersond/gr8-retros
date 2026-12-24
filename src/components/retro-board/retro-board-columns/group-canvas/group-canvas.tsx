'use client'

import { useMemo, useRef, useState } from 'react'
import {
  Background,
  Controls,
  Panel,
  ReactFlow,
  type CoordinateExtent,
  type ReactFlowInstance,
} from '@xyflow/react'
import clsx from 'clsx'
import { GroupingProblemMessage } from '../grouping-problem-message'
import { CanvasCard } from './canvas-card'
import { CanvasFrame } from './canvas-frame'
import { CANVAS_LIMIT, MARGIN } from './constants'
import { GroupCanvasBar } from './group-canvas-bar'
import { startViewport } from './layout'
import { toNodes, withLocalState } from './nodes'
import { PickedCardsBar } from './picked-cards-bar'
import { useCanvasDrag } from './use-canvas-drag'
import { useCanvasGrouping } from './use-canvas-grouping'
import { usePickedCards } from './use-picked-cards'
import { useColumnMap } from '@/components/column-badge'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import type { CanvasNode } from './types'
import '@xyflow/react/style.css'

const NODE_TYPES = { card: CanvasCard, frame: CanvasFrame }
// Turns a shortcut off. Leaving the prop out would keep its default key.
const NO_KEY: string[] = []
const EXTENT: CoordinateExtent = [
  [0, 0],
  [CANVAS_LIMIT, CANVAS_LIMIT],
]
const PAN_EXTENT: CoordinateExtent = [
  [-MARGIN, -MARGIN],
  [CANVAS_LIMIT, CANVAS_LIMIT],
]
// Cards glide to where they end up, so it shows what someone else has moved. Not
// while this person is dragging: the card would lag behind the pointer.
// The underscores are escaped because Tailwind reads them as spaces.
const GLIDE = String.raw`motion-safe:[&_.react-flow\_\_node]:transition-transform motion-safe:[&_.react-flow\_\_node]:duration-200`
const LABELS = {
  'node.a11yDescription.default':
    'Press Space to pick this card, and Enter to group the picked cards.',
  'node.a11yDescription.keyboardDisabled': '',
}

export function GroupCanvas() {
  const { board, layout, isLoaded, problem, save } = useCanvasGrouping()
  const [flow, setFlow] = useState<ReactFlowInstance<CanvasNode>>()
  const { pickedIds, action, toggle, clear, act } = usePickedCards(
    board,
    layout,
    save,
  )
  const areaRef = useRef<HTMLDivElement>(null)
  // On a touch screen a swipe that starts on a card has to scroll, so a card is
  // only dragged once it has been picked.
  const isTouch = useMediaQuery('(pointer: coarse)')
  const columnMap = useColumnMap()
  const { settings } = useBoardSettings()
  const showAuthor = settings.cardAuthoring.enabled

  const toCanvas = (event: MouseEvent | TouchEvent) => {
    const { clientX, clientY } =
      'changedTouches' in event ? event.changedTouches[0] : event
    return (
      flow?.screenToFlowPosition({ x: clientX, y: clientY }) ?? { x: 0, y: 0 }
    )
  }
  const { moved, savingIds, targetId, isHolding, ...drag } = useCanvasDrag(
    board,
    layout,
    save,
    toCanvas,
  )

  const nodes = useMemo(
    () =>
      toNodes(board, layout, {
        columnMap,
        showAuthor,
        pickedIds,
        isDraggable: id =>
          !savingIds.includes(id) && (!isTouch || pickedIds.includes(id)),
      }),
    [board, layout, columnMap, showAuthor, pickedIds, savingIds, isTouch],
  )

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') clear()
    // Undefined unless a card itself has the focus, not a name being typed.
    const { id } = (event.target as HTMLElement).dataset
    if (!id || !layout[id]) return
    if (event.key === ' ') toggle(id)
    else if (event.key === 'Enter') act()
    else return
    event.preventDefault()
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <GroupCanvasBar hasGroups={board.groups.length > 0} isTouch={isTouch} />
      <div
        ref={areaRef}
        className={clsx('min-h-0 flex-1', !isHolding && GLIDE)}
        onKeyDown={handleKeyDown}
      >
        {isLoaded && (
          <ReactFlow
            className='bg-page'
            nodes={withLocalState(nodes, moved, targetId)}
            nodeTypes={NODE_TYPES}
            onInit={instance => {
              setFlow(instance)
              const screen = areaRef.current?.getBoundingClientRect()
              if (screen) {
                void instance.setViewport(startViewport(board, layout, screen))
              }
            }}
            onNodesChange={drag.letGoIfOver}
            onNodeDragStart={(_, node) => drag.pickUp(node)}
            onNodeDrag={drag.drag}
            onNodeDragStop={(event, node) => {
              // Not when the drag starts: on a touch screen that would stop the
              // card from being draggable, and so end the drag.
              clear()
              void drag.drop(event, node)
            }}
            onNodeClick={(_, node) => node.type === 'card' && toggle(node.id)}
            onPaneClick={clear}
            ariaLabelConfig={LABELS}
            elementsSelectable={false}
            selectionKeyCode={NO_KEY}
            multiSelectionKeyCode={NO_KEY}
            nodeDragThreshold={4}
            nodeExtent={EXTENT}
            translateExtent={PAN_EXTENT}
            panOnScroll
            zIndexMode='manual'
            zoomOnDoubleClick={false}
            minZoom={0.25}
            attributionPosition='bottom-left'
          >
            <Background bgColor='transparent' />
            <Controls showInteractive={false} position='top-right' />
            {pickedIds.length > 0 && !isHolding && (
              <Panel position='bottom-center'>
                <PickedCardsBar
                  key={pickedIds[0]}
                  board={board}
                  pickedIds={pickedIds}
                  action={action}
                  onAct={act}
                  onClear={clear}
                />
              </Panel>
            )}
            {problem && (
              <Panel
                position='top-center'
                className='rounded-lg border border-border-light bg-paper px-3 py-2'
              >
                <GroupingProblemMessage problem={problem} />
              </Panel>
            )}
          </ReactFlow>
        )}
      </div>
    </div>
  )
}
