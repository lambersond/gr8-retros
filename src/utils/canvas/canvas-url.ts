import { boardApiPath, boardPath } from '@/utils/board-url'

/** Where people add notes from their phone. */
export const phoneNotesPath = (boardId: string) => `${boardPath(boardId)}/notes`

export const canvasUrl = (
  boardId: string,
  part:
    | 'notes'
    | 'places'
    | 'colors'
    | 'columns'
    | 'view'
    | 'quad-chart'
    | 'quad-chart/columns',
) => boardApiPath(boardId, part)
