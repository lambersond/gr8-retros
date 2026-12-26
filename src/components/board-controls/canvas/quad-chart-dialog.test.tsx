import { mockManyFetch, screen, useUser } from '@test-utils'
import { QuadChartDialog } from './quad-chart-dialog'

jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    boardId: 'board 1',
    quadChart: {
      template: 'swot',
      isOn: false,
      x: 0,
      y: 0,
      names: ['Strengths', 'To fix', 'Opportunities', 'Threats'],
    },
  }),
}))
jest.mock('@/utils/telemetry')

it('shows the last chart as it was, and puts up another one: again if it fails', async () => {
  const fetchMock = mockManyFetch([{ status: 500 }, { responseData: {} }])
  const onClose = jest.fn()
  const { user } = useUser(<QuadChartDialog onClose={onClose} />)
  expect(
    screen.getByRole('button', { name: /SWOT.*As you left it.*To fix/ }),
  ).toBeInTheDocument()
  const impact = screen.getByRole('button', { name: /Impact.*Quick wins/ })

  await user.click(impact)
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(onClose).not.toHaveBeenCalled()

  await user.click(impact)
  expect(fetchMock).toHaveBeenLastCalledWith(
    '/api/board/board%201/quad-chart',
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ template: 'impact' }),
    }),
  )
  expect(onClose).toHaveBeenCalledTimes(1)
})
