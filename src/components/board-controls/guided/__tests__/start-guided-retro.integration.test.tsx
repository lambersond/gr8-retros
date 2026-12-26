import { render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { StartGuidedRetroButton } from '../start-guided-retro-button'
import { useAutoStartGuidedRetro } from '../use-auto-start-guided-retro'
import { PaymentTier } from '@/enums'
import { requestGuidedStart } from '@/utils/guided-retros'
import type { GuidedRetroStatus } from '@/server/guided-retro/types'

const mockStartGuidedRetro = jest.fn()
const mockOpenModal = jest.fn()
const mockSetPopoverOpen = jest.fn()
let mockTier: PaymentTier
let mockHasFacilitator: boolean
let mockControls: { isReady: boolean; isActive: boolean }

jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ boardId: 'My retro?', boardTier: mockTier }),
  useBoardPermissions: () => ({ user: { hasFacilitator: mockHasFacilitator } }),
}))
jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ startGuidedRetro: mockStartGuidedRetro }),
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      isReady: mockControls.isReady,
      boardControls: { guided: { isActive: mockControls.isActive } },
    }),
}))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
}))
jest.mock('@/components/common', () => ({
  usePopover: () => ({ setOpen: mockSetPopoverOpen }),
}))

const ENDPOINT = '/api/board/My%20retro%3F/guided-retro'

/** A server where a start takes `status`, or can't be reached. */
const serverSays = (status?: GuidedRetroStatus) => {
  globalThis.fetch = jest.fn(async (_url, init) => {
    if (!status) throw new Error('offline')
    const isRefused = init?.method === 'POST' && status.access === 'used-up'
    return { ok: !isRefused, json: async () => status } as Response
  })
}

const posts = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === 'POST')
    .map(([url]) => url)

const button = () => screen.getByRole('button', { name: 'Start Guided Retro' })

const AutoStart = () => {
  useAutoStartGuidedRetro()
  return <></>
}

describe('starting a guided retro', () => {
  beforeEach(() => {
    mockTier = PaymentTier.FREE
    mockHasFacilitator = true
    mockControls = { isReady: true, isActive: false }
    mockStartGuidedRetro.mockImplementation(async () => {})
    globalThis.sessionStorage.clear()
  })

  describe('from the button', () => {
    it.each<[GuidedRetroStatus, string]>([
      [{ access: 'free', remaining: 2 }, '2 of 3 free guided retros left'],
      [
        { access: 'restart', remaining: 0 },
        'Starting again here won’t use another one',
      ],
    ])(
      'on a free board with %j: counts it, then starts',
      async (status, hint) => {
        serverSays(status)
        render(<StartGuidedRetroButton />)
        expect(await screen.findByText(hint)).toBeVisible()

        await userEvent.click(button())

        expect(posts()).toEqual([ENDPOINT])
        expect(mockStartGuidedRetro).toHaveBeenCalledTimes(1)
        expect(mockSetPopoverOpen).toHaveBeenCalledWith(false)
      },
    )

    it('points to the plans once they are used up', async () => {
      serverSays({ access: 'used-up', remaining: 0 })
      render(<StartGuidedRetroButton />)

      expect(await screen.findByRole('link')).toHaveAttribute('href', '/plans')
      expect(button()).toBeDisabled()
    })

    it('says so when the server cannot count it, and does not start', async () => {
      serverSays()
      render(<StartGuidedRetroButton />)

      await userEvent.click(button())

      expect(screen.getByRole('alert')).toHaveTextContent('didn')
      expect(mockStartGuidedRetro).not.toHaveBeenCalled()
      expect(button()).toBeEnabled()
    })

    it('starts on a paid board whatever the server says', async () => {
      mockTier = PaymentTier.SUPPORTER
      serverSays()
      render(<StartGuidedRetroButton />)

      await userEvent.click(button())

      expect(mockStartGuidedRetro).toHaveBeenCalledTimes(1)
      expect(posts()).toEqual([ENDPOINT])
    })

    it('switches to the plans when the last one went in another tab', async () => {
      serverSays({ access: 'free', remaining: 1 })
      render(<StartGuidedRetroButton />)
      await screen.findByText('1 of 3 free guided retros left')

      serverSays({ access: 'used-up', remaining: 0 })
      await userEvent.click(button())

      expect(screen.getByText('0 of 3 free guided retros left')).toBeVisible()
      expect(screen.getByRole('link')).toHaveAttribute('href', '/plans')
    })

    it('says so when the board could not be told', async () => {
      mockTier = PaymentTier.SUPPORTER
      serverSays({ access: 'included', remaining: 3 })
      mockStartGuidedRetro.mockRejectedValue(new Error('disconnected'))
      render(<StartGuidedRetroButton />)

      await userEvent.click(button())

      expect(screen.getByRole('alert')).toBeVisible()
      expect(mockSetPopoverOpen).not.toHaveBeenCalled()
    })

    it('waits until the board has loaded', () => {
      mockControls.isReady = false
      serverSays({ access: 'free', remaining: 3 })
      render(<StartGuidedRetroButton />)

      expect(button()).toBeDisabled()
    })
  })

  describe('on a board made for one', () => {
    it('starts once, when the board and the role have loaded', async () => {
      mockControls.isReady = false
      mockHasFacilitator = false
      serverSays({ access: 'free', remaining: 2 })
      requestGuidedStart('My retro?')
      const { rerender, unmount } = render(<AutoStart />)

      mockControls = { isReady: true, isActive: false }
      rerender(<AutoStart />)
      expect(posts()).toEqual([])

      mockHasFacilitator = true
      rerender(<AutoStart />)
      await waitFor(() => expect(mockStartGuidedRetro).toHaveBeenCalledTimes(1))

      // Neither ending it nor a refresh may start another.
      unmount()
      render(<AutoStart />)
      expect(posts()).toEqual([ENDPOINT])
    })

    it.each([
      ['another board was', 'Another board', false],
      ['one is running already', 'My retro?', true],
    ])('does nothing when %s', async (_, requestedFor, isActive) => {
      mockControls.isActive = isActive
      serverSays({ access: 'free', remaining: 2 })
      requestGuidedStart(requestedFor)
      render(<AutoStart />)

      expect(posts()).toEqual([])
      expect(mockStartGuidedRetro).not.toHaveBeenCalled()
    })

    it.each([
      ['none are left', { access: 'used-up', remaining: 0 }, /used all/],
      ['the server is out of reach', undefined, /try again/],
    ] as const)('explains itself when %s', async (_, status, message) => {
      serverSays(status)
      requestGuidedStart('My retro?')
      render(<AutoStart />)

      await waitFor(() =>
        expect(mockOpenModal).toHaveBeenCalledWith(
          'ConfirmModal',
          expect.objectContaining({ message: expect.stringMatching(message) }),
        ),
      )
      expect(mockStartGuidedRetro).not.toHaveBeenCalled()
    })
  })
})
