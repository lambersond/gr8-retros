/** Where people add notes from their phone. */
export const phoneNotesPath = (boardId: string) =>
  `/retro/${encodeURIComponent(boardId)}/notes`

export const canvasUrl = (
  boardId: string,
  part: 'notes' | 'places' | 'columns',
) => `/api/board/${encodeURIComponent(boardId)}/${part}`
