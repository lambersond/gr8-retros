import { render, screen } from '@testing-library/react'
import { ChangelogProvider } from './provider'
import { useChangelog } from './use-changelog'

let mockIsAuthenticated: boolean
const mockRendered = jest.fn()

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isAuthenticated: mockIsAuthenticated }),
}))

function UnviewedCount() {
  const { ready, unviewedCount } = useChangelog()
  mockRendered()
  return ready && <p>{unviewedCount} new</p>
}

const show = () =>
  render(
    <ChangelogProvider>
      <UnviewedCount />
    </ChangelogProvider>,
  )

describe('providers/changelog', () => {
  // A change while the page starts brings the loader back over the page.
  it('changes nothing while nobody is signed in', () => {
    mockIsAuthenticated = false
    show()

    expect(mockRendered).toHaveBeenCalledTimes(1)
  })

  it('counts what was not seen before in this browser', async () => {
    mockIsAuthenticated = true
    localStorage.setItem('changelog:viewed', '[1]')
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [{ id: 1 }, { id: 2 }, { id: 3 }] }),
    })
    show()

    expect(await screen.findByText('2 new')).toBeInTheDocument()
  })
})
