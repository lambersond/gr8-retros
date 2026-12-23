import { act, renderHook, waitFor } from '@test-utils'
import Cookies from 'js-cookie'
import { useAuth } from './use-auth'
import { COOKIE_KEY_LAST_ACCOUNT_ID, COOKIE_KEY_USER_ID } from '@/constants'
import { PaymentTier } from '@/enums'
import { isAnonymousId } from '@/utils/anonymous-id'

const mockUseSession = jest.fn().mockReturnValue({})
const mockUseFeatureFlags = jest.fn()

jest.mock('./use-feature-flags', () => ({
  useFeatureFlags: () => mockUseFeatureFlags(),
}))

jest.mock('next-auth/react', () => ({
  useSession: () => mockUseSession(),
  signIn: jest.fn(),
  signOut: jest.fn(),
}))

const ACCOUNT = 'cmg1x8k2p0000v8l4h3b2a1z9'
const sessionIs = (status: string, id?: string) =>
  mockUseSession.mockReturnValue({
    data: id ? { user: { id, name: 'Olive' } } : undefined,
    status,
  })

describe('hooks/use-auth', () => {
  it('should return all info when auth is enabled', async () => {
    const mockUser = {
      id: 'user-1',
      name: 'Test User',
      email: 'test@rms.org',
      image: 'https://example.com/image.jpg',
    }

    mockUseFeatureFlags.mockReturnValue({
      flags: { isAuthEnabled: true },
    })
    mockUseSession.mockReturnValue({
      data: {
        user: mockUser,
      },
      status: 'authenticated',
    })

    const { result } = renderHook(() => useAuth())

    await waitFor(() => {
      expect(result.current).toEqual({
        isAuthenticated: true,
        isLoading: false,
        session: expect.objectContaining({
          user: mockUser,
        }),
        signIn: expect.any(Function),
        signOut: expect.any(Function),
        status: 'authenticated',
        user: {
          ...mockUser,
          paymentTier: PaymentTier.FREE,
        },
        isEnabled: true,
      })
    })
  })
  describe('who the browser says it is', () => {
    beforeEach(() => {
      Cookies.remove(COOKIE_KEY_USER_ID)
      Cookies.remove(COOKIE_KEY_LAST_ACCOUNT_ID)
      mockUseFeatureFlags.mockReturnValue({ flags: { isAuthEnabled: true } })
    })

    it('never puts the account id in the guest cookie', () => {
      sessionIs('authenticated', ACCOUNT)

      const { result } = renderHook(() => useAuth())

      expect(result.current.user.id).toBe(ACCOUNT)
      expect(isAnonymousId(Cookies.get(COOKIE_KEY_USER_ID))).toBe(true)
    })

    it('shows a returning user as themselves only until the session has loaded', () => {
      Cookies.set(COOKIE_KEY_LAST_ACCOUNT_ID, ACCOUNT)
      sessionIs('loading')
      const { result, rerender } = renderHook(() => useAuth())
      expect(result.current.user.id).toBe(ACCOUNT)
      expect(result.current.isAuthenticated).toBe(false)

      // The session turns out to have expired.
      sessionIs('unauthenticated')
      rerender()

      expect(result.current.user.id).toBe(Cookies.get(COOKIE_KEY_USER_ID))
      expect(isAnonymousId(result.current.user.id)).toBe(true)
      expect(Cookies.get(COOKIE_KEY_LAST_ACCOUNT_ID)).toBeUndefined()
    })

    it('signs out to the guest id the server will know this browser by', async () => {
      sessionIs('authenticated', ACCOUNT)
      const { result, rerender } = renderHook(() => useAuth())

      await act(() => result.current.signOut())
      sessionIs('unauthenticated')
      rerender()

      expect(result.current.user.id).toBe(Cookies.get(COOKIE_KEY_USER_ID))
      expect(isAnonymousId(result.current.user.id)).toBe(true)
      expect(Cookies.get(COOKIE_KEY_LAST_ACCOUNT_ID)).toBeUndefined()
    })
  })
})
