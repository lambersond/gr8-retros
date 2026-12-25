export const canvasUrl = (
  boardId: string,
  part: 'notes' | 'places' | 'columns',
) => `/api/board/${encodeURIComponent(boardId)}/${part}`
