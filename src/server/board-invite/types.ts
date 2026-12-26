import type { BoardRole } from '@/enums'

export type InviteSettings = {
  invite: { token: string; expiresAt: Date | null } | null
  members: { role: BoardRole; user: { id: string } }[]
}
