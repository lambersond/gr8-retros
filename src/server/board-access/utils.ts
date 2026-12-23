import type { BoardAccessSettings } from './types'

/**
 * Whether a user can open a board, and so take part in it. Private boards are
 * for their members, unless their owner lets anyone with the link in.
 */
export function canOpenBoard(
  settings: BoardAccessSettings | null | undefined,
  userId: string,
): boolean {
  if (!settings?.isPrivate || settings.privateOpenAccess) return true

  return (
    settings.ownerId === userId ||
    settings.members.some(member => member.user.id === userId)
  )
}
