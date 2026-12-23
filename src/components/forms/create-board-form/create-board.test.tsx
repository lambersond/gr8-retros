import { mockFetch, screen, useUser, waitFor } from '@test-utils'
import { CreateBoardForm } from './create-board'

describe('components/forms/create-board-form', () => {
  it('still creates a board when the free guided retros are used up', async () => {
    const onSubmit = jest.fn()
    mockFetch({ responseData: { available: true } })
    const { user } = useUser(
      <CreateBoardForm onSubmit={onSubmit} guidedRetrosLeft={0} />,
    )

    expect(screen.getByText('0 of 3 free guided retros left')).toBeVisible()
    expect(screen.getByRole('checkbox')).toBeDisabled()

    await user.type(screen.getByLabelText('Board Name'), 'Sprint 12')
    const submit = screen.getByRole('button', { name: 'Create board' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    expect(onSubmit).toHaveBeenCalledWith({
      boardName: 'Sprint 12',
      isGuided: false,
    })
  })
})
