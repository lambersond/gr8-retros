'use client'

import { useMemo, useRef } from 'react'
import {
  Background,
  Controls,
  Panel,
  ReactFlow,
  ViewportPortal,
  type CoordinateExtent,
} from '@xyflow/react'
import clsx from 'clsx'
import { flushSync } from 'react-dom'
import { CanvasBar } from './canvas-bar'
import { CanvasCard } from './canvas-card'
import { CanvasFrame } from './canvas-frame'
import { LockedNotice } from './locked-notice'
import { toNodes, withLocalState } from './nodes'
import { NoteComposer } from './note-composer'
import { PhonePanel } from './phone-panel'
import { PickedCardsBar } from './picked-cards-bar'
import { useCanvas } from './use-canvas'
import { useCanvasDrag } from './use-canvas-drag'
import { useComposer } from './use-composer'
import { useNoteLook } from './use-note-look'
import { usePhonePanel } from './use-phone-panel'
import { usePickedCards } from './use-picked-cards'
import { MIN_ZOOM, useViewport } from './use-viewport'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import {
  CANVAS_LIMIT,
  CARD_PADDING,
  GROUP_HEADER,
  LINE_HEIGHT,
  NOTES_COLUMN,
} from '@/utils/canvas/constants'
import { layoutCanvas } from '@/utils/canvas/layout'
import type { NewNotes } from '../hooks/types'
import '@xyflow/react/style.css'

const NODE_TYPES = { card: CanvasCard, frame: CanvasFrame }
// Turns a shortcut off. Leaving the prop out would keep its default key.
const NO_KEY: string[] = []
const EXTENT: CoordinateExtent = [
  [-CANVAS_LIMIT, -CANVAS_LIMIT],
  [CANVAS_LIMIT, CANVAS_LIMIT],
]
// Notes glide to where they end up, so it shows what someone else has moved. Not
// while this person is dragging: the note would lag behind the pointer.
// The underscores are escaped because Tailwind reads them as spaces.
const GLIDE = String.raw`motion-safe:[&_.react-flow\_\_node]:transition-transform motion-safe:[&_.react-flow\_\_node]:duration-200`
const LABELS = {
  'node.a11yDescription.default':
    'Press Space to pick this note, and Enter to group the picked notes or take them out of their group.',
  'node.a11yDescription.keyboardDisabled': '',
}
const LOCKED_LABELS = { ...LABELS, 'node.a11yDescription.default': '' }

const isEmptySpot = (target: EventTarget) =>
  (target as HTMLElement).classList.contains('react-flow__pane')

/** The board as one surface, to put notes anywhere on and group them. */
export function RetroCanvas({ newNotes }: Readonly<{ newNotes: NewNotes }>) {
  const { board, problem, save } = useCanvas(newNotes.unsaved)
  const { settings, isCanvasLocked: isLocked } = useBoardSettings()
  const showAuthor = settings.cardAuthoring.enabled
  const getLook = useNoteLook()
  const isTouch = useMediaQuery('(pointer: coarse)')

  const areaRef = useRef<HTMLDivElement>(null)
  const addNoteRef = useRef<HTMLButtonElement>(null)
  const { start, show, showForTyping, toCanvas, getVisibleArea } =
    useViewport(areaRef)
  const ownLayout = useMemo(() => layoutCanvas(board), [board])
  const composer = useComposer({
    layout: ownLayout,
    getVisibleArea,
    show: showForTyping,
    addNotes: newNotes.addNotes,
  })
  const { box } = composer
  // It may be where there is no canvas to see any more.
  const phonePanel = usePhonePanel(() => box && showForTyping(box))
  const layout = useMemo(
    () => (box ? layoutCanvas(board, [box]) : ownLayout),
    [board, box, ownLayout],
  )

  const { pickedIds, action, toggle, clear, act } = usePickedCards(
    board,
    layout,
    save,
  )
  const { moved, savingIds, targetId, heldId, ...drag } = useCanvasDrag(
    board,
    layout,
    save,
    event => {
      const { clientX, clientY } =
        'changedTouches' in event ? event.changedTouches[0] : event
      return toCanvas({ x: clientX, y: clientY })
    },
  )

  const nodes = useMemo(
    () =>
      toNodes(board, layout, {
        getLook,
        showAuthor,
        pickedIds,
        isLocked,
        isTouch,
        savingIds,
      }),
    [
      board,
      layout,
      getLook,
      showAuthor,
      pickedIds,
      isLocked,
      savingIds,
      isTouch,
    ],
  )

  // On an empty canvas it stays open: what else is there to do?
  const isEmpty = board.cards.length === 0
  const closeComposer = (content?: string) => {
    if (content === undefined && !isEmpty) {
      // Closed with a key, so the keyboard needs somewhere to go on from.
      flushSync(() => composer.close())
      addNoteRef.current?.focus()
    } else if (content || !isEmpty) composer.close(content)
  }

  // Likewise for the buttons that go away along with the picked notes.
  const focusLastPicked = () =>
    areaRef.current
      ?.querySelector<HTMLElement>(`[data-id="${pickedIds.at(-1)}"]`)
      ?.focus()

  const pick = (id: string) => {
    if (!isLocked) toggle(id)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement
    // What is being typed has its own use for these keys.
    if (target.matches('input, textarea')) return
    if (event.key === 'Escape') {
      if (target.closest('[role="toolbar"]')) focusLastPicked()
      clear()
    }
    // Undefined unless a note itself has the focus.
    const { id } = target.dataset
    if (!id || !layout[id]) return
    if (event.key === ' ') pick(id)
    else if (event.key === 'Enter') act()
    else return
    event.preventDefault()
  }

  // Shows the group whose name Tab went to. React Flow only does it for notes.
  const handleKeyUp = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement
    if (event.key !== 'Tab' || !target.matches('button')) return
    const id = target.closest<HTMLElement>('.react-flow__node')?.dataset.id
    if (id && layout[id]) show({ ...layout[id], height: GROUP_HEADER })
  }

  const handleDoubleClick = (event: React.MouseEvent) => {
    if (isLocked || !isEmptySpot(event.target)) return
    const { x, y } = toCanvas({ x: event.clientX, y: event.clientY })
    // With the pointer where the text starts.
    composer.openAt({
      x: x - CARD_PADDING,
      y: y - CARD_PADDING - LINE_HEIGHT / 2,
    })
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <CanvasBar
        board={board}
        isLocked={isLocked}
        isTouch={isTouch}
        problem={problem}
        hasFailedNotes={newNotes.hasFailed}
        addNoteRef={addNoteRef}
        phonePanel={phonePanel}
        onAddNote={composer.open}
        onRetryNotes={newNotes.retry}
      />
      {isLocked && <LockedNotice />}
      <div className='flex min-h-0 flex-1'>
        {phonePanel.isOpen && !isLocked && (
          <PhonePanel id={phonePanel.id} onClose={phonePanel.close} />
        )}
        <div
          ref={areaRef}
          className={clsx('min-w-0 flex-1', !heldId && GLIDE)}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onDoubleClick={handleDoubleClick}
        >
          <ReactFlow
            className='bg-page'
            nodes={withLocalState(nodes, moved, heldId, targetId)}
            nodeTypes={NODE_TYPES}
            onInit={instance => {
              start(instance, layout)
              if (isEmpty && !isLocked) composer.open()
            }}
            onNodesChange={drag.letGoIfOver}
            onNodeDragStart={(_, node) => drag.pickUp(node)}
            onNodeDrag={drag.drag}
            onNodeDragStop={(event, node) => {
              // Not when the drag starts: on a touch screen that would stop the
              // note from being draggable, and so end the drag.
              clear()
              void drag.drop(event, node)
            }}
            onNodeClick={(_, node) => node.type === 'card' && pick(node.id)}
            onPaneClick={clear}
            ariaLabelConfig={isLocked ? LOCKED_LABELS : LABELS}
            elementsSelectable={false}
            selectionKeyCode={NO_KEY}
            multiSelectionKeyCode={NO_KEY}
            nodeDragThreshold={4}
            nodeExtent={EXTENT}
            translateExtent={EXTENT}
            panOnScroll
            zIndexMode='manual'
            zoomOnDoubleClick={false}
            minZoom={MIN_ZOOM}
            attributionPosition='bottom-left'
          >
            <Background bgColor='transparent' />
            <Controls showInteractive={false} position='top-right' />
            {box && (
              <ViewportPortal>
                <NoteComposer
                  box={box}
                  look={getLook(NOTES_COLUMN)}
                  isAnonymous={settings.canvas.subsettings.anonymous.enabled}
                  onAdd={composer.add}
                  onResize={composer.resize}
                  onClose={closeComposer}
                />
              </ViewportPortal>
            )}
            {pickedIds.length > 0 && !heldId && (
              <Panel position='bottom-center'>
                <PickedCardsBar
                  key={pickedIds[0]}
                  board={board}
                  pickedIds={pickedIds}
                  action={action}
                  onAct={() => {
                    focusLastPicked()
                    act()
                  }}
                  onClear={() => {
                    focusLastPicked()
                    clear()
                  }}
                />
              </Panel>
            )}
          </ReactFlow>
        </div>
      </div>
    </div>
  )
}
