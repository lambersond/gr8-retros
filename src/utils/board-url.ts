import { decodeBoardId } from '@/lib/board-id'

// People name boards as they like, and the name is the board's id. Unless it is
// encoded, `Sprint #12` leads to a board called `Sprint `.

export const boardPath = (boardId: string) =>
  `/retro/${isStoredEncoded(boardId) ? boardId : encodeURIComponent(boardId)}`

/** The name, unless that looks encoded: `60%40` leads to `60@`, so it gets that. */
export const newBoardId = (name: string) =>
  isStoredEncoded(name) ? decodeBoardId(name) : name

export const boardApiPath = (boardId: string, part: string) =>
  `/api/board/${encodeURIComponent(boardId)}/${part}`

// Until June 2026 the id of a new board was stored encoded, as `My%20Board`. Ever
// since, links to those have opened `My Board`, so that is where their cards are.
const isStoredEncoded = (boardId: string) =>
  encodeURIComponent(decodeBoardId(boardId)) === boardId
