import { render, screen, userEvent } from '@test-utils'
import { GroupUpvoteModal } from './group-upvote-modal'

jest.mock('@/hooks/use-modals', () => ({
  useModals: () => ({ closeModal: jest.fn() }),
}))

describe('components/modals/group-upvote-modal', () => {
  it.each([
    ['gives an upvote to a card', 'Slow builds', ['a', true]],
    ['takes back the one it has', 'Flaky tests', ['b', false]],
  ])('%s', async (_, content, expected) => {
    const onUpvote = jest.fn()
    render(
      <GroupUpvoteModal
        cards={[
          { id: 'a', content: 'Slow builds', upvotes: 2, isUpvoted: false },
          { id: 'b', content: 'Flaky tests', upvotes: 1, isUpvoted: true },
        ]}
        onUpvote={onUpvote}
      />,
    )

    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(content) }),
    )

    expect(onUpvote.mock.calls).toEqual([expected])
  })
})
