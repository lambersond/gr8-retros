import { userHasPermission } from '@/lib/roles'
import type { InviteSettings } from './types'

/**
 * The invite link, for those who may copy it: whoever has it can become a
 * member of the board. Nobody else is even told that there is one.
 */
export function getInviteFor(
  { invite, members }: InviteSettings,
  userId: string,
) {
  const role = members.find(member => member.user.id === userId)?.role
  return userHasPermission('private.copyLink', role) ? invite : undefined
}
