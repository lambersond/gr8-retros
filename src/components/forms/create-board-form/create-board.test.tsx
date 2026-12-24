import { mockFetch, render, screen, useUser, waitFor } from '@test-utils'
import { CreateBoardForm } from './create-board'

describe('components/forms/create-board-form', () => {
  it('still creates a board when the free guided retros are used up', async () => {
    const onSubmit = jest.fn()
    mockFetch({ responseData: { available: true } })
    const { user } = useUser(
      <CreateBoardForm onSubmit={onSubmit} guidedRetrosLeft={0} />,
    )

    expect(screen.getByText('0 of 3 free guided retros left')).toBeVisible()
    expect(screen.getByRole('radio', { name: 'Guided retro' })).toBeDisabled()

    await user.type(screen.getByLabelText('Board Name'), 'Sprint 12')
    const submit = screen.getByRole('button', { name: 'Create board' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    expect(onSubmit).toHaveBeenCalledWith({
      boardName: 'Sprint 12',
      boardType: 'standard',
    })
  })

  it.each([
    ['locked, with the plan it takes', false],
    ['there to pick with a plan', true],
  ])('has the canvas %s', (_, includesCanvas) => {
    render(
      <CreateBoardForm onSubmit={jest.fn()} includesCanvas={includesCanvas} />,
    )

    const canvas = screen.getByRole<HTMLInputElement>('radio', {
      name: 'Canvas',
    })
    expect(canvas.disabled).toBe(!includesCanvas)
    const plan = screen.queryByRole('link', { name: 'Supporter' })
    expect(!!plan).toBe(!includesCanvas)
  })
})
