/**
 * A board's id is the name someone gave it, like `Sprint 12`. In the address bar
 * it is encoded, and Next.js hands it to pages and `useParams` that way.
 *
 * Decode it right where it comes from the address, and only once: a second time
 * makes `50%50 split` into `50P split`. The params of API routes and whatever
 * the browser sends along are decoded already.
 */
export function decodeBoardId(boardId: string): string {
  try {
    return decodeURIComponent(boardId)
  } catch {
    // Someone typed a name with a loose % in the address bar.
    return boardId
  }
}
