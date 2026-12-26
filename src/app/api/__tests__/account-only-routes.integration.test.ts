/**
 * @jest-environment node
 */
import * as columns from '../board/[boardId]/columns/route'
import * as guidedRetro from '../board/[boardId]/guided-retro/route'
import * as boardName from '../board/[boardId]/name/route'
import * as quadrantColumns from '../board/[boardId]/quad-chart/columns/route'
import * as quadChart from '../board/[boardId]/quad-chart/route'
import * as view from '../board/[boardId]/view/route'
import * as board from '../board/route'
import * as accessRequest from '../board-settings/[settingsId]/access-request/route'
import * as claim from '../board-settings/[settingsId]/claim/route'
import * as revokeInvite from '../board-settings/[settingsId]/invite/revoke/route'
import * as member from '../board-settings/[settingsId]/member/route'
import * as reset from '../board-settings/[settingsId]/reset/route'
import * as settings from '../board-settings/[settingsId]/route'
import * as transfer from '../board-settings/[settingsId]/transfer/route'
import * as acceptInvite from '../invite/[tokenId]/route'
import * as invite from '../invite/route'
import * as billing from '../stripe/portal/route'
import type { NextRequest } from 'next/server'

// Every id is refused before any of these would be reached.
jest.mock('@/auth', () => ({ auth: async () => {} }))
jest.mock('@/lib/ably', () => ({}))
jest.mock('@/lib/stripe', () => ({}))
jest.mock('@/server/board', () => ({}))
jest.mock('@/server/board-access-request', () => ({}))
jest.mock('@/server/board-invite', () => ({}))
jest.mock('@/server/board-settings', () => ({}))
jest.mock('@/server/canvas', () => ({}))
jest.mock('@/server/guided-retro', () => ({}))

let mockUserId: string
jest.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'gr8retros.userId' ? { name, value: mockUserId } : undefined,
  }),
}))

type Route = (req: NextRequest, context: never) => Promise<Response>

const ROUTES: [string, Route][] = [
  ['request access', accessRequest.POST],
  ['list access requests', accessRequest.GET],
  ['answer an access request', accessRequest.PUT],
  ['claim a board', claim.PUT],
  ['revoke an invite link', revokeInvite.DELETE],
  ['add a member', member.POST],
  ['change a role', member.PUT],
  ['remove a member', member.DELETE],
  ['reset settings', reset.POST],
  ['change settings', settings.PUT],
  ['delete a board', settings.DELETE],
  ['transfer a board', transfer.POST],
  ['rename a board', boardName.PUT],
  ['create an owned board', board.POST],
  ['turn groups into columns', columns.POST],
  ['switch the view', view.PUT],
  ['put up a quad chart', quadChart.PUT],
  ['rename a quadrant', quadChart.PATCH],
  ['turn quadrants into columns', quadrantColumns.POST],
  ['see what a guided retro takes', guidedRetro.GET],
  ['start a guided retro', guidedRetro.POST],
  ['accept an invite', acceptInvite.GET],
  ['create an invite link', invite.POST],
  ['open billing', billing.POST],
]

describe('account-only routes', () => {
  it.each(ROUTES)('%s needs a session, not a cookie', async (_, route) => {
    for (const id of [
      'cmg1x8k2p0000v8l4h3b2a1z9', // someone's account id
      '019b4c1e-7a10-7c3e-8a55-0123456789ab', // a guest's
    ]) {
      mockUserId = id
      const response = await route({} as NextRequest, {} as never)
      expect(response.status).toBe(401)
    }
  })
})
