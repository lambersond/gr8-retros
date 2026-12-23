import { renderHook } from '@test-utils'
import {
  clearFreshConnectionReload,
  reloadWithFreshConnection,
} from './recovery'
import { useAblyIdentityGuard } from './use-ably-identity-guard'

const ACCOUNT = 'cmg1x8k2p0000v8l4h3b2a1z9'
const GUEST = '019b4c1e-7a10-7c3e-8a55-0123456789ab'

const mockAbly = {
  auth: { clientId: undefined as string | undefined },
  connection: { state: 'connected', on: jest.fn(), off: jest.fn() },
}
const mockUseAuth = jest.fn()

jest.mock('ably/react', () => ({ useAbly: () => mockAbly }))
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => mockUseAuth() }))
jest.mock('./recovery', () => ({
  clearFreshConnectionReload: jest.fn(),
  reloadWithFreshConnection: jest.fn(() => true),
}))

const userIs = (id: string, status = 'authenticated') =>
  mockUseAuth.mockReturnValue({ status, user: { id } })

const connectionIs = (state: string, clientId?: string) => {
  mockAbly.connection.state = state
  mockAbly.auth.clientId = clientId
}

describe('providers/ably/useAblyIdentityGuard', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it.each([
    ['a guest signed in', ACCOUNT, 'authenticated', GUEST],
    ['an account signed out', GUEST, 'unauthenticated', ACCOUNT],
  ])('reloads on a fresh connection when %s', (_, id, status, connectedAs) => {
    userIs(id, status)
    connectionIs('connected', connectedAs)

    renderHook(() => useAblyIdentityGuard())

    expect(reloadWithFreshConnection).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an account', ACCOUNT, 'authenticated'],
    ['a guest', GUEST, 'unauthenticated'],
  ])('confirms a matching connection for %s', (_, id, status) => {
    userIs(id, status)
    connectionIs('connected', id)

    renderHook(() => useAblyIdentityGuard())

    expect(reloadWithFreshConnection).not.toHaveBeenCalled()
    expect(clearFreshConnectionReload).toHaveBeenCalled()
  })

  it('reloads when the session ends while the page is open', () => {
    userIs(ACCOUNT)
    connectionIs('connected', ACCOUNT)
    const { rerender } = renderHook(() => useAblyIdentityGuard())
    expect(reloadWithFreshConnection).not.toHaveBeenCalled()

    userIs(GUEST, 'unauthenticated')
    rerender()

    expect(reloadWithFreshConnection).toHaveBeenCalledTimes(1)
  })

  it('waits for the session, whose user id is a guess until then', () => {
    userIs(ACCOUNT, 'loading')
    connectionIs('connected', GUEST)

    renderHook(() => useAblyIdentityGuard())

    expect(reloadWithFreshConnection).not.toHaveBeenCalled()
  })

  it('leaves an offline page alone until the connection settles', () => {
    userIs(GUEST, 'unauthenticated')
    connectionIs('disconnected', ACCOUNT)

    renderHook(() => useAblyIdentityGuard())
    expect(reloadWithFreshConnection).not.toHaveBeenCalled()

    const [states, onSettled] = mockAbly.connection.on.mock.lastCall
    onSettled()

    expect(states).toEqual(['connected', 'failed'])
    expect(reloadWithFreshConnection).toHaveBeenCalledTimes(1)
  })

  it('stops after one reload if the mismatch persists', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.mocked(reloadWithFreshConnection).mockReturnValueOnce(false)
    userIs(ACCOUNT)
    connectionIs('connected', GUEST)

    renderHook(() => useAblyIdentityGuard())

    expect(error).toHaveBeenCalled()
  })
})
