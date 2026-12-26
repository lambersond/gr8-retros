import { mockManyFetch, screen, useUser, within } from '@test-utils'
import { TurnIntoColumnsDialog } from './turn-into-columns-dialog'
import type { ColumnSource } from './types'

jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board 1' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    isCanvasLocked: false,
    quadChart: {
      template: 'swot',
      isOn: true,
      x: 0,
      y: 0,
      names: ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'],
    },
  }),
}))
jest.mock('@/providers/retro-board/columns', () => ({
  useBoardColumns: () => ({
    columns: [
      { columnType: 'GOOD', label: 'Went well', index: 0 },
      { columnType: 'NOTES', label: 'Notes', index: 1 },
    ],
  }),
}))
jest.mock('@/utils/telemetry')

const mockNote = (id: string, cardGroupId?: string) => ({
  id,
  cardGroupId,
  createdAt: new Date(2026, 0, 1),
  column: 'NOTES',
})
jest.mock('@/providers/retro-board/cards', () => ({
  useBoardCards: () => ({
    cards: { a: mockNote('a', 'g'), b: mockNote('b', 'g'), c: mockNote('c') },
    groups: {
      g: {
        id: 'g',
        label: 'Meetings',
        column: 'GOOD',
        cardIds: ['a', 'b'],
        canvasX: 5000,
        canvasY: 0,
      },
    },
  }),
}))

const setUp = (source: ColumnSource = 'groups') => {
  const onClose = jest.fn()
  const view = useUser(
    <TurnIntoColumnsDialog source={source} onClose={onClose} />,
  )
  return { ...view, onClose }
}

describe('TurnIntoColumnsDialog', () => {
  it('shows the columns there will be, and waits for them once it is done', async () => {
    const fetchMock = mockManyFetch([{ responseData: {} }])
    const { user, onClose } = setUp()

    const columns = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(columns.map(column => column.textContent)).toEqual([
      'Meetings2 notes',
      'Notes1 note',
    ])

    await user.click(screen.getByRole('button', { name: 'Make 1 column' }))

    expect(fetchMock.mock.lastCall?.[0]).toBe('/api/board/board%201/columns')
    expect(screen.getByRole('button', { name: /making/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(onClose).not.toHaveBeenCalled()
  })

  it('makes one of each quadrant if there is a chart', async () => {
    const fetchMock = mockManyFetch([{ responseData: {} }])
    const { user } = setUp('quadrants')

    // The group is beside the chart, so its column stays.
    const columns = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(columns.map(column => column.textContent)).toEqual([
      'Strengths0 notes',
      'Weaknesses0 notes',
      'Opportunities0 notes',
      'Threats1 note',
      'Went well2 notes',
    ])

    await user.click(screen.getByRole('button', { name: 'Make 4 columns' }))
    expect(fetchMock.mock.lastCall?.[0]).toBe(
      '/api/board/board%201/quad-chart/columns',
    )
  })

  it('can be tried again when it fails', async () => {
    mockManyFetch([{ status: 500 }])
    const { user } = setUp()

    await user.click(screen.getByRole('button', { name: 'Make 1 column' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /make 1/i })).toBeEnabled()
  })
})
