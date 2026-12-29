import { renderHook } from '@test-utils'
import { useOwnNotes } from './use-own-notes'
import { layoutCanvas } from '@/utils/canvas/layout'
import type { CanvasBoard } from '@/utils/canvas/types'

const mockOpenModal = jest.fn()
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
}))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/providers/retro-board/cards', () => ({
  useBoardCards: () => ({
    cards: {
      a: { creatorId: 'me' },
      b: { creatorId: 'me' },
      theirs: { creatorId: 'you' },
    },
  }),
}))

const note = (id: string, cardGroupId?: string) => ({
  id,
  content: id,
  createdAt: new Date(2026, 0, 1),
  column: 'NOTES',
  createdBy: 'Ann',
  at: { x: 0, y: 0 },
  cardGroupId,
})
const board: CanvasBoard = {
  cards: [note('a'), note('b', 'pair'), note('theirs', 'pair'), note('new')],
  groups: [{ id: 'pair', label: '', column: 'NOTES', at: { x: 300, y: 0 } }],
}
const tell = jest.fn()
const deleteNotes = jest.fn()

const render = () =>
  renderHook(
    board =>
      useOwnNotes({ board, layout: layoutCanvas(board), tell, deleteNotes }),
    { initialProps: board },
  )
const setUp = () => render().result.current

describe('useOwnNotes', () => {
  it('asks before it deletes this person’s own notes, and leaves the others', () => {
    const onDeleted = jest.fn()
    const { result, rerender } = render()
    result.current.askToDelete(['a', 'theirs', 'b'], onDeleted)
    const [modal, question] = mockOpenModal.mock.lastCall

    expect(modal).toBe('ConfirmModal')
    expect(question.title).toBe('Delete your 2 notes?')
    expect(question.message).toContain('The other one stays')
    expect(deleteNotes).not.toHaveBeenCalled()

    // Someone moves the group while this person is asked.
    const [pair] = board.groups
    const moved = { ...board, groups: [{ ...pair, at: { x: 700, y: 400 } }] }
    rerender(moved)
    question.onConfirm()
    // The last note of the group stays where it is by now.
    const { x, y } = layoutCanvas(moved).theirs
    expect(deleteNotes).toHaveBeenCalledWith(['a', 'b'], { theirs: { x, y } })
    expect(onDeleted).toHaveBeenCalled()
  })

  it('only says whose notes they are if none is this person’s own', () => {
    setUp().askToDelete(['theirs'], jest.fn())

    expect(mockOpenModal).not.toHaveBeenCalled()
    expect(tell).toHaveBeenCalledWith({
      text: 'Only the person who wrote a note can delete it.',
    })
  })

  it.each([
    ['this person’s own', 'a', board.cards[0], 0],
    ['someone else’s', 'theirs', undefined, 1],
    ['one that is still being saved', 'new', undefined, 0],
  ])('finds %s note to edit, or says why not', (_, id, found, told) => {
    expect(setUp().findToEdit(id)).toBe(found)
    expect(tell).toHaveBeenCalledTimes(told)
  })
})
