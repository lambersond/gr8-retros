'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Background,
  Controls,
  Panel,
  ReactFlow,
  ViewportPortal,
  type CoordinateExtent,
} from '@xyflow/react'
import clsx from 'clsx'
import { uniq } from 'lodash'
import { createPortal, flushSync } from 'react-dom'
import { AddNoteButtons } from './add-note-buttons'
import { CanvasCard } from './canvas-card'
import { CanvasFrame } from './canvas-frame'
import { CanvasMessages } from './canvas-messages'
import { CanvasNotice } from './canvas-notice'
import { CanvasQuadrant } from './canvas-quadrant'
import { MIN_ZOOM } from './fit-canvas'
import { LockedNotice } from './locked-notice'
import { quadrantId, toNodes, withLocalState } from './nodes'
import { NoteComposer } from './note-composer'
import { PhonePanel } from './phone-panel'
import { PickedCardsBar } from './picked-cards-bar'
import { QuadrantActions } from './quadrant-actions'
import { sortNotes } from './sorting'
import { useCanvas } from './use-canvas'
import { useCanvasDrag } from './use-canvas-drag'
import { useCanvasNews } from './use-canvas-news'
import { useComposer } from './use-composer'
import { useHiddenFeedbackButton } from './use-hidden-feedback-button'
import { useNewChart } from './use-new-chart'
import { useNoteLook } from './use-note-look'
import { usePickedCards } from './use-picked-cards'
import { useViewport } from './use-viewport'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useBoardSettings } from '@/providers/retro-board/board-settings'
import {
  AUTO_COLOR,
  CANVAS_LIMIT,
  GROUP_HEADER,
  NOTES_COLUMN,
} from '@/utils/canvas/constants'
import { layoutCanvas } from '@/utils/canvas/layout'
import { findQuadrant, quadrantRects } from '@/utils/canvas/quad-chart'
import type { RetroCanvasProps } from './types'
import type { NoteColor } from '@/utils/canvas/types'
import '@xyflow/react/style.css'

const NODE_TYPES = {
  card: CanvasCard,
  frame: CanvasFrame,
  quadrant: CanvasQuadrant,
}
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
const KEYS =
  'Press Space to pick this note, and Enter to group the picked notes or take them out of their group.'
const toLabels = (description: string) => ({
  'node.a11yDescription.default': description,
  'node.a11yDescription.keyboardDisabled': '',
})

const isEmptySpot = (target: EventTarget) =>
  (target as HTMLElement).classList.contains('react-flow__pane')

// In the box for a new note or in a name, and it isn't saved yet.
const hasTyped = (area: HTMLElement | null) =>
  [...(area?.querySelectorAll('textarea, input') ?? [])].some(field =>
    (field as HTMLInputElement).value.trim(),
  )

/** The board as one surface, to put notes anywhere on and group them. */
export function RetroCanvas({
  newNotes,
  actionsSlot,
  hasPhonePanel,
  onClosePhonePanel,
}: Readonly<RetroCanvasProps>) {
  useHiddenFeedbackButton()
  const { board, problem, save, color } = useCanvas(newNotes.unsaved)
  const { settings, isCanvasLocked: isLocked } = useBoardSettings()
  const showAuthor = settings.cardAuthoring.enabled
  const isAnonymous = settings.canvas.subsettings.anonymous.enabled
  // People tend to stick to a color or a place, which would say who wrote what.
  const hidesWriters = isAnonymous || !showAuthor
  const getLook = useNoteLook()
  const isTouch = useMediaQuery('(pointer: coarse)')

  const areaRef = useRef<HTMLDivElement>(null)
  const addNoteRef = useRef<HTMLButtonElement>(null)
  const [toolsSlot, setToolsSlot] = useState<HTMLElement | null>()
  // For the notes this person adds from now on.
  const [pickedColor, setPickedColor] = useState<NoteColor>()
  const newColor = hidesWriters ? undefined : pickedColor
  const { start, show, showAll, showForTyping, toCanvas, getVisibleArea } =
    useViewport(areaRef)
  const { chart } = board
  const ownLayout = useMemo(() => layoutCanvas(board), [board])
  const ownQuadrants = useMemo(
    () => quadrantRects(board, ownLayout),
    [board, ownLayout],
  )
  const composer = useComposer({
    layout: ownLayout,
    chart,
    getVisibleArea,
    show: showForTyping,
    addNotes: (contents, spots) => newNotes.addNotes(contents, spots, newColor),
    hidesWriters,
  })
  const { box } = composer
  // The panel takes up room, maybe right where someone is typing.
  useEffect(() => {
    if (hasPhonePanel && box) showForTyping(box)
  }, [hasPhonePanel])
  const layout = useMemo(
    () => (box ? layoutCanvas(board, [box]) : ownLayout),
    [board, box, ownLayout],
  )
  const quadrants = useMemo(() => quadrantRects(board, layout), [board, layout])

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
      toNodes(board, layout, quadrants, {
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
      quadrants,
      getLook,
      showAuthor,
      pickedIds,
      isLocked,
      savingIds,
      isTouch,
    ],
  )

  // What is in hand goes in the quadrant it is over.
  const quadrantUnder =
    heldId && !targetId
      ? findQuadrant(chart, { ...layout[heldId], ...moved[heldId] })
      : undefined
  const litId =
    quadrantUnder === undefined ? targetId : quadrantId(quadrantUnder)

  // On an empty canvas it stays open: what else is there to do?
  const isBlank = board.cards.length === 0 && !chart
  const closeComposer = (content?: string) => {
    if (content === undefined && !isBlank) {
      // Closed with a key, so the keyboard needs somewhere to go on from.
      const quadrant = box && findQuadrant(chart, box)
      flushSync(() => composer.close())
      const addButton =
        quadrant === undefined
          ? addNoteRef.current
          : areaRef.current?.querySelector<HTMLElement>(
              `[data-id="${quadrantId(quadrant)}"] [title="Add note"]`,
            )
      addButton?.focus()
    } else if (content || !isBlank) composer.close(content)
  }

  const { news, tell, close: closeNews } = useCanvasNews()
  const showChart = () => showAll(ownLayout, ownQuadrants)
  useNewChart(chart, {
    isBusy: () => !!heldId || hasTyped(areaRef.current),
    show: () => {
      composer.close()
      showChart()
    },
    tell,
  })

  // Likewise for the buttons that go away along with the picked notes.
  const focusCard = (id?: string) =>
    areaRef.current?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus()
  const focusLastPicked = () => focusCard(pickedIds.at(-1))

  const pick = (id: string) => {
    if (!isLocked) toggle(id)
  }

  const labels = useMemo(() => {
    if (isLocked) return toLabels('')
    const names = chart?.names.map((name, i) => `${i + 1} for ${name}`)
    return toLabels(
      names ? `${KEYS} Move it with a number: ${names.join(', ')}.` : KEYS,
    )
  }, [isLocked, chart])

  const picked = board.cards.filter(({ id }) => pickedIds.includes(id))
  const pickedPapers = uniq(
    picked.map(card => getLook(card.column, card.color).paper),
  )

  /** Undefined is beside the chart. */
  const moveTo = (cardIds: string[], quadrant?: number) => {
    const area = getVisibleArea()
    const sorted = sortNotes(board, layout, nodes, cardIds, area, quadrant)
    if (!sorted) return
    clear()
    void save({ type: 'move', places: sorted.places })
    tell({ text: sorted.text })
    // The menu gives the focus back to its button first.
    requestAnimationFrame(() => focusCard(sorted.nextId))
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
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey
    const quadrant = '1234'.indexOf(event.key)
    // Held a little too long, one note after the other would go there.
    const canSort = !isLocked && !hasModifier && !event.repeat
    if (event.key === ' ') pick(id)
    else if (event.key === 'Enter') act()
    else if (quadrant !== -1 && canSort) {
      moveTo(pickedIds.includes(id) ? pickedIds : [id], quadrant)
    } else return
    event.preventDefault()
  }

  // Shows the group or the quadrant whose name Tab went to. React Flow only does
  // it for notes.
  const handleKeyUp = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement
    if (event.key !== 'Tab' || !target.matches('button')) return
    const id = target.closest<HTMLElement>('.react-flow__node')?.dataset.id
    const node = nodes.find(other => other.id === id)
    if (!node) return
    const { position, width = 0 } = node
    show({ ...position, width, height: GROUP_HEADER })
  }

  const handleDoubleClick = (event: React.MouseEvent) => {
    if (isLocked || !isEmptySpot(event.target)) return
    composer.openAt(toCanvas({ x: event.clientX, y: event.clientY }))
  }

  return (
    <>
      {actionsSlot &&
        !isLocked &&
        createPortal(
          <AddNoteButtons buttonRef={addNoteRef} onAddNote={composer.open} />,
          actionsSlot,
        )}
      {isLocked && <LockedNotice />}
      <div className='flex min-h-0 flex-1'>
        {hasPhonePanel && !isLocked && (
          <PhonePanel onClose={onClosePhonePanel} />
        )}
        <div
          ref={areaRef}
          className={clsx('@container min-w-0 flex-1', !heldId && GLIDE)}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onDoubleClick={handleDoubleClick}
        >
          <QuadrantActions value={{ addNoteIn: composer.openInQuadrant }}>
            <ReactFlow
              className='bg-page'
              nodes={withLocalState(nodes, moved, heldId, litId)}
              nodeTypes={NODE_TYPES}
              onInit={instance => {
                start(instance, layout, quadrants)
                if (isBlank && !isLocked) composer.open()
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
              ariaLabelConfig={labels}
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
              {box && (
                <ViewportPortal>
                  <NoteComposer
                    box={box}
                    look={getLook(NOTES_COLUMN, newColor)}
                    isAnonymous={isAnonymous}
                    toolsSlot={toolsSlot}
                    isColorPicked={!!newColor}
                    onPickColor={
                      hidesWriters
                        ? undefined
                        : name =>
                            setPickedColor(
                              name === AUTO_COLOR ? undefined : name,
                            )
                    }
                    onAdd={composer.add}
                    onResize={composer.resize}
                    onClose={closeComposer}
                  />
                </ViewportPortal>
              )}
              {/* On a narrow canvas it goes above the facilitator's remote. */}
              <Panel
                position='bottom-center'
                className='flex flex-col items-center gap-2 group-has-data-remote/page:@max-2xl:mb-36'
              >
                <CanvasMessages
                  problem={problem}
                  hasFailedNotes={newNotes.hasFailed}
                  onRetryNotes={newNotes.retry}
                />
                <CanvasNotice
                  // It can be on top of what is being typed.
                  news={box && !news?.canShowChart ? undefined : news}
                  onShowChart={() => {
                    closeNews()
                    // Ends typing, which is somewhere else.
                    addNoteRef.current?.focus()
                    showChart()
                  }}
                  onClose={closeNews}
                />
                <div ref={setToolsSlot} className='contents' />
                {pickedIds.length > 0 && !heldId && (
                  <PickedCardsBar
                    key={pickedIds[0]}
                    board={board}
                    pickedIds={pickedIds}
                    paper={
                      pickedPapers.length === 1 ? pickedPapers[0] : undefined
                    }
                    isColorPicked={picked.some(
                      card => card.color && card.color !== AUTO_COLOR,
                    )}
                    action={action}
                    onAct={() => {
                      focusLastPicked()
                      act()
                    }}
                    onMove={quadrant => moveTo(pickedIds, quadrant)}
                    onPickColor={name => {
                      focusLastPicked()
                      clear()
                      color(Object.fromEntries(pickedIds.map(id => [id, name])))
                    }}
                    onClear={() => {
                      focusLastPicked()
                      clear()
                    }}
                  />
                )}
              </Panel>
              {/* Last, so that Tab goes from a note to what can be done with it. */}
              <Controls showInteractive={false} position='top-right' />
            </ReactFlow>
          </QuadrantActions>
        </div>
      </div>
    </>
  )
}
