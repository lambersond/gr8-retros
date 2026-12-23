import { type NextRequest, NextResponse } from 'next/server'
import { withAccount } from '@/lib/auth-handlers'
import { boardInviteService } from '@/server/board-invite'
import type { WithUserUser } from '@/types'

export const DELETE = withAccount(
  async (
    _req: NextRequest,
    {
      params,
    }: {
      params: Promise<{
        settingsId: string
      }>
    },
    user: WithUserUser,
  ) => {
    const { settingsId } = await params

    await boardInviteService.deleteInviteByBoardSettingsId(settingsId, user.id)

    return NextResponse.json({ success: true })
  },
)
