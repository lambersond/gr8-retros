'use client'

import { useState } from 'react'
import type { NumberIncrementorProps } from './types'

const STEP_BUTTON =
  'size-8 flex items-center justify-center bg-tertiary border-none cursor-pointer text-text-secondary text-base font-medium transition-all duration-200 select-none hover:bg-paper hover:text-text-primary active:bg-text-secondary active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-tertiary disabled:text-text-secondary disabled:hover:bg-tertiary disabled:hover:text-text-secondary'

export function NumberIncrementor({
  id,
  defaultValue = 0,
  value: controlledValue,
  onChange,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
}: Readonly<NumberIncrementorProps>) {
  const [internalValue, setInternalValue] = useState(defaultValue)

  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : internalValue

  const updateValue = (next: number) => {
    const bounded = Math.min(max, Math.max(min, next))
    if (!isControlled) setInternalValue(bounded)
    onChange?.(bounded)
  }

  const handleDecrement = () => updateValue(value - 1)
  const handleIncrement = () => updateValue(value + 1)

  const handleInputChange: React.ChangeEventHandler<
    HTMLInputElement
  > = event => {
    const parsed = Number.parseInt(event.target.value, 10)
    if (!Number.isNaN(parsed)) updateValue(parsed)
  }

  return (
    <div
      className=' w-fit flex items-center border border-border-light rounded-md overflow-hidden bg-white
        focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10'
    >
      <button
        type='button'
        aria-label='Decrease'
        onClick={handleDecrement}
        disabled={value <= min}
        className={STEP_BUTTON}
      >
        -
      </button>
      <input
        id={id}
        type='number'
        value={value}
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        className='
          w-8 h-8 border-none text-center text-sm text-text-primary bg-paper
          outline-none font-medium
          [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0
          [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0
          [&[type=number]]:[-moz-appearance:textfield]
        '
        onChange={handleInputChange}
      />
      <button
        type='button'
        aria-label='Increase'
        onClick={handleIncrement}
        disabled={value >= max}
        className={STEP_BUTTON}
      >
        +
      </button>
    </div>
  )
}
