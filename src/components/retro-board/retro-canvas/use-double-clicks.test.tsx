import { useState } from 'react'
import { fireEvent, render, screen } from '@test-utils'
import { useDoubleClicks } from './use-double-clicks'

const onNote = jest.fn()
const onToolbar = jest.fn()
const onCanvas = jest.fn()

/** With a toolbar that is in the way of a note, or of nothing. */
function Canvas() {
  const [hasToolbar, setHasToolbar] = useState(true)
  return (
    <div {...useDoubleClicks(onNote)}>
      <button className='react-flow__node-card' data-id='slow'>
        Note
      </button>
      <button onClick={onCanvas} onDoubleClick={onCanvas}>
        Canvas
      </button>
      {hasToolbar && (
        <div role='toolbar'>
          <button onClick={onToolbar}>Color</button>
          <button onClick={() => setHasToolbar(false)}>Edit</button>
        </div>
      )}
    </div>
  )
}

const click = (text: string, detail: number) => {
  const target = screen.getByText(text)
  const keepsFocus = !fireEvent.mouseDown(target, { detail })
  fireEvent.click(target, { detail })
  if (detail === 2) fireEvent.doubleClick(target, { detail })
  return keepsFocus
}

describe('useDoubleClicks', () => {
  it('is for the note, also if a toolbar came up over it', () => {
    render(<Canvas />)

    click('Note', 1)
    click('Color', 2)

    expect(onNote.mock.calls).toEqual([['slow']])
    expect(onToolbar).not.toHaveBeenCalled()
  })

  it('is for the button, also if that is gone by then', () => {
    render(<Canvas />)

    click('Edit', 1)
    expect(click('Canvas', 2)).toBe(true)

    expect(onCanvas).not.toHaveBeenCalled()
    expect(onNote).not.toHaveBeenCalled()
  })

  it('leaves any other click alone', () => {
    render(<Canvas />)

    click('Note', 1)
    click('Color', 1)
    click('Color', 2)
    click('Canvas', 1)
    expect(click('Canvas', 2)).toBe(false)

    expect(onToolbar).toHaveBeenCalledTimes(2)
    expect(onCanvas).toHaveBeenCalledTimes(3)
    expect(onNote).not.toHaveBeenCalled()
  })
})
