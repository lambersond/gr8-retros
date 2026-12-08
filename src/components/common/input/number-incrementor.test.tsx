import { fireEvent, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { NumberIncrementor } from './number-incrementor'

const decrease = () => screen.getByRole('button', { name: 'Decrease' })
const increase = () => screen.getByRole('button', { name: 'Increase' })

describe('components/common/input/number-incrementor', () => {
  it.each([
    ['the minimum', 1, true, false],
    ['a value in between', 50, false, false],
    ['the maximum', 100, false, true],
  ])('disables stepping past the bounds at %s', (_, value, atMin, atMax) => {
    render(<NumberIncrementor value={value} min={1} max={100} />)

    expect(decrease()).toHaveProperty('disabled', atMin)
    expect(increase()).toHaveProperty('disabled', atMax)
  })

  it.each([
    ['above the maximum', '250', 100],
    ['below the minimum', '0', 1],
    ['within the bounds', '7', 7],
  ])('keeps a typed value %s in range', (_, typed, expected) => {
    const onChange = jest.fn()
    render(
      <NumberIncrementor value={3} min={1} max={100} onChange={onChange} />,
    )

    fireEvent.change(screen.getByRole('spinbutton'), {
      target: { value: typed },
    })

    expect(onChange).toHaveBeenCalledWith(expected)
  })

  it('steps freely without bounds', async () => {
    const onChange = jest.fn()
    render(<NumberIncrementor onChange={onChange} />)

    await userEvent.click(decrease())

    expect(onChange).toHaveBeenCalledWith(-1)
    expect(screen.getByRole('spinbutton')).toHaveValue(-1)
  })
})
