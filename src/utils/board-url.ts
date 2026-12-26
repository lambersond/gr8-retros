// People name boards as they like, and the name is the board's id. Unless it is
// encoded, `Sprint #12` leads to a board called `Sprint `.

export const boardPath = (boardId: string) =>
  `/retro/${encodeURIComponent(boardId)}`

export const boardApiPath = (boardId: string, part: string) =>
  `/api/board/${encodeURIComponent(boardId)}/${part}`
