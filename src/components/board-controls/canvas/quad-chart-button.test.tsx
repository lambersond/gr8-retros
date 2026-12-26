import { mockManyFetch, screen, useUser } from '@test-utils'
import { QuadChartButton } from './quad-chart-button'

const mockSetPopoverOpen = jest.fn()
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    boardId: 'board-1',
    quadChart: { template: 'swot', isOn: true },
  }),
}))
jest.mock('@/components/common', () => ({
  usePopover: () => ({ setOpen: mockSetPopoverOpen }),
}))
jest.mock('@/utils/telemetry')

it('hides the chart: again if it fails', async () => {
  const fetchMock = mockManyFetch([{ status: 500 }, {}])
  const { user } = useUser(<QuadChartButton onChoose={jest.fn()} />)
  const hide = screen.getByRole('button', { name: 'Hide Quad Chart' })

  await user.click(hide)
  expect(screen.getByRole('alert')).toHaveTextContent('still there')
  expect(mockSetPopoverOpen).not.toHaveBeenCalled()

  await user.click(hide)
  expect(fetchMock).toHaveBeenLastCalledWith(
    '/api/board/board-1/quad-chart',
    expect.objectContaining({
      method: 'PUT',
      // eslint-disable-next-line unicorn/no-null -- JSON leaves out undefined
      body: JSON.stringify({ template: null }),
    }),
  )
  expect(mockSetPopoverOpen).toHaveBeenCalledWith(false)
})
