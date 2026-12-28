import { screen, useUser, waitFor } from '@test-utils'
import { ManageUsersModal } from './manage-users-modal'
import type { BoardMember } from '@/types'

jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: jest.fn() }),
}))

const MEMBERS = [
  { role: 'MEMBER', user: { id: 'bea', name: 'Bea' } },
] as BoardMember[]

const setUp = (ok: boolean) => {
  globalThis.fetch = jest.fn(async () => ({ ok }) as Response)
  return useUser(
    <ManageUsersModal hasEdit members={MEMBERS} settingsId='settings-1' />,
  )
}

describe('ManageUsersModal', () => {
  const { fetch } = globalThis
  afterEach(() => {
    globalThis.fetch = fetch
  })

  it.each([
    ['keeps', 'the new role', true, 'Facilitator'],
    ['goes back from', 'a role that was refused', false, 'Member'],
  ])('%s %s', async (_, __, ok, shown) => {
    const { user } = setUp(ok)

    await user.click(screen.getByRole('button', { name: 'Member' }))
    await user.click(screen.getByText('Facilitator'))

    await waitFor(() =>
      expect(screen.getByRole('button', { name: shown })).toBeInTheDocument(),
    )
  })

  it.each([
    ['takes out someone who was removed', true],
    ['keeps someone it could not remove', false],
  ])('%s', async (_, ok) => {
    const { user } = setUp(ok)

    await user.click(screen.getAllByRole('button').at(-1)!)

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    expect(screen.queryAllByText('Bea')).toHaveLength(ok ? 0 : 1)
  })
})
