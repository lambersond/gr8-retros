import { mockManyFetch, screen, useUser, within } from '@test-utils'
import { TurnIntoColumnsDialog } from './turn-into-columns-dialog'
import type { CanvasBoard } from '@/utils/canvas/types'

jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board 1' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({ isCanvasLocked: false }),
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

const at = { x: 0, y: 0 }
const note = (id: string, cardGroupId?: string) => ({
  id,
  cardGroupId,
  content: id,
  createdAt: new Date(2026, 0, 1),
  createdBy: 'Ann',
  column: 'NOTES',
  at,
})
const board: CanvasBoard = {
  cards: [note('a', 'g'), note('b', 'g'), note('c')],
  groups: [{ id: 'g', label: 'Meetings', at }],
}

const setUp = () => {
  const onClose = jest.fn()
  const view = useUser(
    <TurnIntoColumnsDialog board={board} onClose={onClose} />,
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
    expect(screen.getByRole('button', { name: /making/i })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('can be tried again when it fails', async () => {
    mockManyFetch([{ status: 500 }])
    const { user } = setUp()

    await user.click(screen.getByRole('button', { name: 'Make 1 column' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /make 1/i })).toBeEnabled()
  })
})
