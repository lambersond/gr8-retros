import type { usePhonePanel } from './use-phone-panel'
import type { ColumnInfo } from '@/components/column-badge'
import type { GroupingProblem } from '@/providers/retro-board/cards'
import type {
  CanvasBoard,
  CanvasCard,
  Places,
  Point,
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

export type NoteLook = Pick<ColumnInfo, 'titleBg' | 'titleText'> & {
  text: string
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
export type CanvasNode = CardNode | FrameNode

export type NoteComposerProps = {
  box: Rect
  look: NoteLook
  isAnonymous: boolean
  /** Puts these on the canvas and moves the box to where the next one goes. */
  onAdd: (contents: string[]) => void
  onResize: (height: number) => void
  /** With what was still in it, if that is to be added. */
  onClose: (content?: string) => void
}

export type CanvasBarProps = {
  board: CanvasBoard
  isLocked: boolean
  isTouch: boolean
  problem?: GroupingProblem
  hasFailedNotes: boolean
  addNoteRef: React.Ref<HTMLButtonElement>
  phonePanel: ReturnType<typeof usePhonePanel>
  onAddNote: () => void
  onRetryNotes: () => void
}
