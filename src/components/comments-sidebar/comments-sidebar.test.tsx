import { screen, useUser, waitFor, within } from '@test-utils'
import { CommentsSidebar } from './comments-sidebar'

const mockAddComment = jest.fn()
let mockTarget: { cardId?: string; groupId?: string }
let mockMemberCards: { id: string; content: string }[]

jest.mock('@/utils/telemetry', () => ({ reportIssue: jest.fn() }))
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ user: { id: 'me' } }),
}))
jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ openModal: jest.fn() }),
}))
jest.mock('@/providers/comments-sidebar', () => ({
  useCommentsActions: () => ({ addComment: mockAddComment }),
  useCommentsSidebar: () => ({ sidebarOpen: true, ...mockTarget }),
  useCommentsSidebarActions: () => ({ closeSidebar: jest.fn() }),
}))
jest.mock(
  '@/providers/retro-board/board-settings/hooks/use-board-permissions',
  () => ({
    useBoardPermissions: () => ({
      userPermissions: { 'comments.restricted.canComment': true },
    }),
  }),
)
const mockComments = ['me', 'someone'].map(creatorId => ({
  id: creatorId,
  creatorId,
  createdBy: creatorId,
  content: `From ${creatorId}`,
  updatedAt: new Date(),
}))
jest.mock('../retro-board', () => ({
  useCardComments: () => mockComments,
  useGroupComments: () => ({ comments: [], memberCards: mockMemberCards }),
}))

// The buttons in the box around a comment's text.
const buttonsBy = (author: string) =>
  within(
    screen.getByText(`From ${author}`).parentElement as HTMLElement,
  ).queryAllByRole('button')

describe('components/comments-sidebar', () => {
  beforeAll(() => {
    // jsdom has no scrolling; the sidebar opens at the newest comment.
    Element.prototype.scrollIntoView = jest.fn()
  })

  beforeEach(() => {
    mockAddComment.mockReset().mockResolvedValue({})
    mockTarget = { cardId: 'card-1' }
    mockMemberCards = []
  })

  it('keeps a comment that was not saved, and clears it once it is', async () => {
    mockAddComment.mockRejectedValueOnce(new Error('offline'))
    const { user } = useUser(<CommentsSidebar />)
    const field = await screen.findByPlaceholderText('Add a comment...')

    await user.type(field, 'Good point{Enter}')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(field).toHaveValue('Good point')

    await user.type(field, '{Enter}')
    await waitFor(() => expect(field).toHaveValue(''))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(mockAddComment.mock.calls).toEqual([
      ['Good point', 'card-1'],
      ['Good point', 'card-1'],
    ])
  })

  it('comments on the card shown as picked, whatever the sidebar moves to', async () => {
    const { user, rerender } = useUser(<CommentsSidebar />)
    const comment = async () => {
      await user.type(
        await screen.findByPlaceholderText('Add a comment...'),
        'Good point{Enter}',
      )
      return mockAddComment.mock.lastCall[1]
    }

    mockTarget = { groupId: 'group' }
    mockMemberCards = ['a', 'b'].map(id => ({ id, content: `Card ${id}` }))
    rerender(<CommentsSidebar />)
    await expect(comment()).resolves.toBe('a')

    await user.selectOptions(screen.getByRole('combobox'), 'Card b')
    await expect(comment()).resolves.toBe('b')

    mockMemberCards = mockMemberCards.slice(0, 1)
    rerender(<CommentsSidebar />)
    await expect(comment()).resolves.toBe('a')
  })

  it('offers to change only your own comments', () => {
    useUser(<CommentsSidebar />)

    expect(buttonsBy('me')).toHaveLength(2)
    expect(buttonsBy('someone')).toHaveLength(0)
  })
})
