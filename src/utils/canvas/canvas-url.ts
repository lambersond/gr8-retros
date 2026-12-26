/** Where people add notes from their phone. */
export const phoneNotesPath = (boardId: string) =>
  `/retro/${encodeURIComponent(boardId)}/notes`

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
) => `/api/board/${encodeURIComponent(boardId)}/${part}`
