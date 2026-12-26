import type { NewNotes } from '../hooks/types'
import type {
  CanvasBoard,
  CanvasCard,
  NoteColor,
  Places,
  Point,
  QuadChart,
  Rect,
} from '@/utils/canvas/types'
import type { Node } from '@xyflow/react'

/** A card and the group it was in when it was picked up, if any. */
export type MovedCard = { cardId: string; fromGroupId?: string }
export type HeldItem = { id: string; fromGroupId?: string }
export type Held = HeldItem & { position: Point; targetId?: string }

/** `places` is where things go once they are on their own. */
export type CanvasAction =
  | { type: 'move'; places: Places }
  | { type: 'leave'; cards: MovedCard[]; places: Places }
  | { type: 'join'; cards: MovedCard[]; groupId: string; places: Places }
  | {
      type: 'group'
      cards: MovedCard[]
      targetCardId: string
      at: Point
      places: Places
    }
  | { type: 'merge'; groupId: string; targetGroupId: string }

export type NoteLook = {
  paper: string
  ink: string
  /** The name of its column. New notes are not from one yet. */
  from?: string
}

export type CardNode = Node<
  {
    card: CanvasCard
    look: NoteLook
    showAuthor: boolean
    isPicked: boolean
    isTarget: boolean
  },
  'card'
>
// Not 'group': React Flow ships a node of that name and styles it.
export type FrameNode = Node<
  { label: string; count: number; isLocked: boolean; isTarget: boolean },
  'frame'
>
export type QuadrantNode = Node<
  {
    template: QuadChart['template']
    quadrant: number
    name: string
    /** What it is for, unless it has been given another name. */
    hint?: string
    count: number
    isLocked: boolean
    /** Something in hand is over it. */
    isTarget: boolean
  },
  'quadrant'
>
export type CanvasNode = CardNode | FrameNode | QuadrantNode

export type EditableNameProps = {
  name: string
  /** For the field, which has nothing else to say what it is for. */
  label: string
  maxLength: number
  className: string
  onRename: (name: string) => Promise<void>
}

export type MoveToButtonProps = {
  /** From left to right, and from top to bottom. */
  names: string[]
  /** Undefined is beside the chart. */
  onMove: (quadrant?: number) => void
}

/** Something that just happened, for as long as it is on screen. */
export type CanvasNews = { id: number; text: string; canShowChart?: boolean }

export type CanvasNoticeProps = {
  news?: CanvasNews
  onShowChart: () => void
  onClose: () => void
}

export type NotePaperProps = {
  look: NoteLook
  className: string
  children: React.ReactNode
}

export type NoteColorsProps = {
  /** The one they have now, if it is the same for all. */
  paper?: string
  /** Somebody picked it. */
  isPicked: boolean
  className?: string
  onPick: (color: NoteColor) => void
}

export type NoteComposerProps = {
  box: Rect
  look: NoteLook
  isAnonymous: boolean
  /** Where on the page its tools go. */
  toolsSlot?: HTMLElement | null
  isColorPicked: boolean
  /** Not there if it would say who wrote what. */
  onPickColor?: (color: NoteColor) => void
  /** Puts these on the canvas and moves the box to where the next one goes. */
  onAdd: (contents: string[]) => void
  onResize: (height: number) => void
  /** With what was still in it, if that is to be added. */
  onClose: (content?: string) => void
}

export type PickedCardsBarProps = {
  board: CanvasBoard
  pickedIds: string[]
  /** The color they have now, if it is the same for all. */
  paper?: string
  isColorPicked: boolean
  action?: CanvasAction
  onAct: () => void
  onMove: MoveToButtonProps['onMove']
  onPickColor: (color: NoteColor) => void
  onClear: () => void
}

export type RetroCanvasProps = {
  newNotes: NewNotes
  /** Where on the page its buttons go: up in the header, clear of the notes. */
  actionsSlot?: HTMLElement | null
  hasPhonePanel: boolean
  onClosePhonePanel: () => void
}
