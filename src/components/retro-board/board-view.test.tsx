import { useEffect } from 'react'
import { act, mockManyFetch, screen, useUser } from '@test-utils'
import { BoardView } from './board-view'
import type { NewNotes, NoteEdits } from './hooks/types'

let mockIsCanvas: boolean
const mockBoard = { cards: { mine: { content: 'Slow' } } }
const mockDispatch = jest.fn()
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
  useBoardCards: () => mockBoard,
  useBoardCardsDispatch: () => mockDispatch,
}))
jest.mock('ably/react', () => ({ useChannel: jest.fn() }))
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
// What is still being typed is saved when the canvas goes away.
const mockType = jest.fn<void, [NewNotes, NoteEdits]>()
function MockCanvas({
  newNotes,
  noteEdits,
}: Readonly<{ newNotes: NewNotes; noteEdits: NoteEdits }>) {
  useEffect(() => () => mockType(newNotes, noteEdits), [])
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
  it.each<[string, (newNotes: NewNotes, edits: NoteEdits) => void]>([
    ['new note', ({ addNotes }) => addNotes(['Half typed'], [{ x: 0, y: 0 }])],
    ['changed note', (_, { edit }) => edit('mine', 'Slow builds')],
  ])(
    'tells everyone of a switch, and keeps a %s that fails to save',
    async (_, type) => {
      mockType.mockImplementation(type)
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
    },
  )
})
