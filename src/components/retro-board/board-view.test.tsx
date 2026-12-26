import { useEffect } from 'react'
import { act, mockManyFetch, screen, useUser } from '@test-utils'
import { BoardView } from './board-view'
import type { NewNotes } from './hooks/types'

let mockIsCanvas: boolean
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    isCanvas: mockIsCanvas,
    settings: {
      canvas: { enabled: true, subsettings: { anonymous: { enabled: false } } },
    },
  }),
}))
jest.mock('@/providers/retro-board/cards', () => ({
  ...jest.requireActual('@/providers/retro-board/cards/enums'),
  useBoardCardsDispatch: () => jest.fn(),
}))
jest.mock('@/providers/ably', () => ({
  ABLY_RECONNECTED_EVENT: 'reconnected',
  askBeforeLeaving: jest.fn(),
}))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me', name: 'Ann' } }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/utils/telemetry')
jest.mock('./retro-board-columns', () => ({
  RetroBoardColumns: () => 'Columns',
}))
// What is still being typed is added when the canvas goes away.
function MockCanvas({ newNotes }: Readonly<{ newNotes: NewNotes }>) {
  const { addNotes } = newNotes
  useEffect(() => () => addNotes(['Half typed'], [{ x: 0, y: 0 }]), [addNotes])
  return 'Canvas'
}
function mockDynamic() {
  return MockCanvas
}
jest.mock('next/dynamic', () => mockDynamic)
jest.mock('./retro-canvas', () => ({}))

const view = () => (
  <BoardView hasPhonePanel={false} onClosePhonePanel={jest.fn()} />
)

describe('BoardView', () => {
  it('tells everyone of a switch, and keeps a note that fails to save', async () => {
    mockIsCanvas = true
    const fetchMock = mockManyFetch([{ status: 500 }, { responseData: [] }])
    const { user, rerender } = useUser(view())
    expect(screen.getByRole('status')).toBeEmptyDOMElement()

    mockIsCanvas = false
    await act(async () => rerender(view()))

    expect(screen.getByRole('status')).toHaveTextContent(/on the columns/)
    expect(screen.getByRole('alert')).toHaveTextContent(/saved yet/)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
