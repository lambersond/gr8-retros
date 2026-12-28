import { act, renderHook } from '@test-utils'
import { useColumnDragDrop } from './use-column-drag-drop'
import { useBoardCards } from '@/providers/retro-board/cards'
import { BoardCardsProvider } from '@/providers/retro-board/cards/provider'
import { updateCardPosition } from '@/server/card/card-service'
import * as cardGroupService from '@/server/card-group/card-group-service'
import type { Board } from '@/types'

const mockOpenModal = jest.fn()

jest.mock('ably/react', () => ({
  useChannel: () => ({ publish: jest.fn().mockResolvedValue({}) }),
}))
jest.mock('@/hooks/use-board-id', () => ({ useBoardId: () => 'board-1' }))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: mockOpenModal }),
}))
jest.mock('@/providers/ably', () => ({ ABLY_RECONNECTED_EVENT: 'reconnected' }))
jest.mock('@/providers/retro-board/board-settings', () => ({
  useBoardSettings: () => ({
    settings: {
      dragAndDrop: {
        subsettings: {
          aiNaming: { enabled: false },
          grouping: { enabled: true },
        },
      },
    },
  }),
}))
jest.mock('@/providers/retro-board/controls', () => ({
  useBoardControlsState: () => false,
}))
jest.mock('@/server/board', () => ({}))
jest.mock('@/server/card/card-service', () => ({
  updateCardPosition: jest.fn(),
}))
jest.mock('@/server/card-group/card-group-service', () => ({
  editCardGroup: jest.fn(),
  groupCards: jest.fn(),
  joinCardGroup: jest.fn(),
  leaveCardGroup: jest.fn(),
}))
jest.mock('@/utils/telemetry')

const service = jest.mocked(cardGroupService)

const board = {
  cards: [
    { id: 'a', column: 'BAD', position: 1 },
    { id: 'b', column: 'GOOD', position: 2 },
    { id: 'e', column: 'GOOD', position: 2 },
    { id: 'c', column: 'BAD', cardGroupId: 'g' },
    { id: 'd', column: 'BAD', cardGroupId: 'g' },
  ],
  cardGroups: [{ id: 'g', label: 'Builds', column: 'BAD', position: 3 }],
} as unknown as Board

// The GOOD column, with only card b on screen, 100 px tall.
const setUp = () => {
  const { result } = renderHook(
    () => ({ ...useColumnDragDrop('GOOD'), ...useBoardCards() }),
    {
      wrapper: ({ children }) => (
        <BoardCardsProvider board={board}>{children}</BoardCardsProvider>
      ),
    },
  )
  const body = document.createElement('div')
  body.innerHTML = '<div data-id="b"></div>'
  const card = body.firstElementChild as HTMLElement
  card.getBoundingClientRect = () =>
    ({ top: 0, bottom: 100, height: 100 }) as DOMRect
  result.current.bodyRef.current = body

  const drop = (data: object, clientY: number) =>
    act(() =>
      result.current.handleDrop({
        preventDefault: jest.fn(),
        clientY,
        dataTransfer: { getData: () => JSON.stringify(data) },
      } as unknown as React.DragEvent),
    )
  return { result, drop }
}
const ON_THE_CARD = 50
const UNDER_THE_CARD = 90

describe('components/retro-board/hooks/use-column-drag-drop', () => {
  it('keeps asking for a name until the group is saved', async () => {
    const { result, drop } = setUp()
    await drop({ id: 'a', kind: 'card' }, ON_THE_CARD)
    const [[modal, { onSubmit }]] = mockOpenModal.mock.calls
    expect(modal).toBe('CreateCardGroupModal')

    service.groupCards.mockRejectedValueOnce(new Error('Offline'))
    await act(() => expect(onSubmit('Tests')).rejects.toThrow())
    expect(result.current.problem).toBe('failed')

    // Someone else moved it: a name won't help, so the pop-up may close.
    service.groupCards.mockResolvedValueOnce(undefined as never)
    await act(() => onSubmit('Tests'))
    expect(result.current.problem).toBe('changed')
    expect(service.groupCards).toHaveBeenLastCalledWith({
      boardId: 'board-1',
      cardId: 'a',
      targetCardId: 'b',
      fromGroupId: undefined,
      column: 'GOOD',
      position: 2,
      label: 'Tests',
    })
  })

  it('moves a card out of its group only if it was still in it', async () => {
    const { result, drop } = setUp()
    const cardC = { id: 'c', kind: 'card', fromGroupId: 'g' }

    service.leaveCardGroup.mockResolvedValueOnce(undefined as never)
    await drop(cardC, UNDER_THE_CARD)
    expect(updateCardPosition).not.toHaveBeenCalled()

    service.leaveCardGroup.mockResolvedValueOnce({
      isEnded: true,
      restoredCards: [
        { cardId: 'c', column: 'BAD', position: 4 },
        { cardId: 'd', column: 'BAD', position: 5 },
      ],
    })
    await drop(cardC, UNDER_THE_CARD)
    expect(result.current.groups).toEqual({})
    expect(result.current.cards.c).toMatchObject({
      column: 'GOOD',
      position: 2.5,
    })
    expect(result.current.cards.d).toMatchObject({ column: 'BAD', position: 5 })
  })

  it('leaves a card that is put back where it was', async () => {
    const { result, drop } = setUp()
    const dragged = document.createElement('div')
    dragged.dataset.id = 'e'
    dragged.className = 'dragging'
    result.current.bodyRef.current!.append(dragged)

    await drop({ id: 'e', kind: 'card' }, UNDER_THE_CARD)

    expect(updateCardPosition).not.toHaveBeenCalled()
  })

  // Someone can have moved that one to another column at the same moment.
  it('says nothing about the column of a card that makes room', async () => {
    const { drop } = setUp()

    await drop({ id: 'a', kind: 'card' }, UNDER_THE_CARD)

    expect(jest.mocked(updateCardPosition).mock.calls).toEqual([
      [{ cardId: 'a', column: 'GOOD', position: 2.5 }],
      [{ cardId: 'e', position: 3 }],
    ])
  })

  it('gives a group dropped on a card that card, and its place', async () => {
    const { result, drop } = setUp()
    service.joinCardGroup.mockResolvedValueOnce({
      group: { id: 'g', label: 'Builds', cardIds: ['b', 'c', 'd'] } as never,
      ended: undefined,
    })

    await drop({ id: 'g', kind: 'group' }, ON_THE_CARD)

    expect(result.current.groups.g).toMatchObject({
      cardIds: ['b', 'c', 'd'],
      column: 'GOOD',
      position: 2,
    })
  })
})
