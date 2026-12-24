import { render, screen, useUser } from '@test-utils'
import { GroupViewSwitch } from '../guided-mode'
import { RetroBoardColumns } from './retro-board-columns'
import { GuidedPhase } from '@/enums'

let mockGuided: { isActive: boolean; phase: GuidedPhase } | undefined
let mockCanvasLoads: boolean
const mockCanvasRequested = jest.fn()

jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: (selector: (s: unknown) => unknown) =>
    selector({
      boardControls: {
        guided: mockGuided,
        facilitatorMode: {
          isActive: mockGuided?.phase === GuidedPhase.DISCUSS,
        },
      },
    }),
}))
jest.mock('./board-columns', () => ({ BoardColumns: () => 'The columns' }))
jest.mock('./facilitator-view', () => ({ FacilitatorView: () => 'Discuss' }))
jest.mock('./group-canvas', () => {
  mockCanvasRequested()
  if (!mockCanvasLoads) throw new Error('chunk gone')
  return { GroupCanvas: () => 'The canvas' }
})
// Everything else in the guided header drags in providers this doesn't need.
jest.mock('../guided-mode', () => ({
  GroupViewSwitch: jest.requireActual('../guided-mode/group-view-switch')
    .GroupViewSwitch,
}))

function Board() {
  return (
    <>
      <GroupViewSwitch />
      <RetroBoardColumns />
    </>
  )
}

function setScreen(isBigEnough: boolean) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    media =>
      ({
        matches: isBigEnough && media.includes('min-width: 768px'),
        media,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as unknown as MediaQueryList,
  )
}

const settle = () => new Promise(resolve => setTimeout(resolve, 50))

describe('components/retro-board/retro-board-columns', () => {
  beforeEach(() => {
    jest.resetModules()
    localStorage.clear()
    mockCanvasLoads = true
    mockGuided = { isActive: true, phase: GuidedPhase.GROUP }
    setScreen(true)
  })

  it('shows the canvas in Group, and remembers going back to the columns', async () => {
    const { user, unmount } = useUser(<Board />)
    expect(await screen.findByText(/The canvas/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show columns' }))
    expect(screen.getByText(/The columns/)).toBeInTheDocument()

    unmount()
    render(<Board />)
    await settle()
    expect(screen.getByText(/The columns/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show canvas' }))
    expect(await screen.findByText(/The canvas/)).toBeInTheDocument()
  })

  it.each([
    ['outside a guided retro', () => (mockGuided = undefined)],
    ['on a small screen', () => setScreen(false)],
  ])(
    'keeps the columns, downloads nothing and offers no switch %s',
    async (_, arrange) => {
      arrange()
      render(<Board />)
      await settle()
      expect(screen.getByText(/The columns/)).toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(mockCanvasRequested).not.toHaveBeenCalled()
    },
  )

  it('has the canvas ready before Group, so moving there never flashes the columns', async () => {
    mockGuided = { isActive: true, phase: GuidedPhase.REFLECT }
    const { rerender } = render(<Board />)
    expect(screen.getByText(/The columns/)).toBeInTheDocument()
    await settle()

    mockGuided = { isActive: true, phase: GuidedPhase.GROUP }
    rerender(<Board />)
    // Straight away, not after a wait.
    expect(screen.getByText(/The canvas/)).toBeInTheDocument()
  })

  it('stays on the columns when the download fails, and tries again on switching back', async () => {
    mockCanvasLoads = false
    const { user } = useUser(<Board />)
    await settle()
    expect(screen.getByText(/The columns/)).toBeInTheDocument()

    mockCanvasLoads = true
    await user.click(screen.getByRole('button', { name: 'Show columns' }))
    await user.click(screen.getByRole('button', { name: 'Show canvas' }))
    expect(await screen.findByText(/The canvas/)).toBeInTheDocument()
  })

  it('goes back to the columns when the group moves on to Vote', async () => {
    const { rerender } = render(<Board />)
    expect(await screen.findByText(/The canvas/)).toBeInTheDocument()
    mockGuided = { isActive: true, phase: GuidedPhase.VOTE }
    rerender(<Board />)
    expect(screen.getByText(/The columns/)).toBeInTheDocument()
  })
})
