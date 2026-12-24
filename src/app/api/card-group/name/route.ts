import { NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { cardGroupService } from '@/server/card-group'

// A route rather than a server action: the browser runs those one at a time, so
// whatever someone moves next would wait for the AI.
export const POST = withUser(async (req: NextRequest) => {
  const { cardGroupId } = await req.json()
  const label = await cardGroupService.nameCardGroup(cardGroupId)
  return NextResponse.json({ label })
})
