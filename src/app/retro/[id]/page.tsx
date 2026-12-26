import { RetroBoardContainer as RetroBoard } from '@/components/retro-board/retro-board-container'
import { decodeBoardId } from '@/lib/board-id'

// No loading state: the board is ready before the page's scripts are, so a
// loader would only come between them.
export default async function RetroPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params

  return <RetroBoard id={decodeBoardId(id)} />
}
