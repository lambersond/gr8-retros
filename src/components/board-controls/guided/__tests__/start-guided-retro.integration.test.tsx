import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { StartGuidedRetroButton } from '../start-guided-retro-button'
import { PaymentTier } from '@/enums'
import type { GuidedRetroStatus } from '@/server/guided-retro/types'

const mockStartGuidedRetro = jest.fn()
const mockSetPopoverOpen = jest.fn()
let mockTier: PaymentTier
let mockIsReady: boolean

jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ boardId: 'My retro?', boardTier: mockTier }),
}))
jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsActions: (selector: (a: unknown) => unknown) =>
    selector({ startGuidedRetro: mockStartGuidedRetro }),
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({ isReady: mockIsReady }),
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

describe('starting a guided retro from the button', () => {
  beforeEach(() => {
    mockTier = PaymentTier.FREE
    mockIsReady = true
    mockStartGuidedRetro.mockImplementation(async () => {})
  })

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
    mockIsReady = false
    serverSays({ access: 'free', remaining: 3 })
    render(<StartGuidedRetroButton />)

    expect(button()).toBeDisabled()
  })
})
