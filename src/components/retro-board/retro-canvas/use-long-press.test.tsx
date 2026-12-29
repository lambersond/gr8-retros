import { act, fireEvent, screen, useUser } from '@test-utils'
import { useLongPress } from './use-long-press'

const onLongPress = jest.fn()
const onLetGo = jest.fn()

function Canvas() {
  return (
    <div {...useLongPress(onLongPress, onLetGo)}>
      <div className='react-flow__node-card' data-id='slow'>
        <p>Slow builds</p>
      </div>
      <p>Nothing here</p>
    </div>
  )
}

const setUp = () => {
  const { user } = useUser(<Canvas />)
  const touch = (keys: string, text = 'Slow builds', y = 50) =>
    user.pointer({
      keys,
      target: screen.getByText(text),
      coords: { clientX: 50, clientY: y },
    })
  const move = (y: number) =>
    user.pointer({
      pointerName: 'TouchA',
      target: screen.getByText('Slow builds'),
      coords: { clientX: 50, clientY: y },
    })
  return { touch, move }
}
const wait = () => act(() => jest.advanceTimersByTime(1000))
/** Whether the browser may make a click of it. */
const canBeClick = () => fireEvent.touchEnd(screen.getByText('Slow builds'))

describe('useLongPress', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true }))
  afterEach(() => jest.useRealTimers())

  it('says which note is held down, and when it is let go', async () => {
    const { touch, move } = setUp()

    await touch('[TouchA>]')
    await move(54)
    expect(onLongPress).not.toHaveBeenCalled()
    wait()
    expect(onLongPress.mock.calls).toEqual([['slow']])
    expect(onLetGo).not.toHaveBeenCalled()

    // Another finger, or a palm, makes no difference by now.
    await touch('[TouchB>][/TouchB]')
    await touch('[/TouchA]')
    expect(onLetGo).toHaveBeenCalled()
    expect(canBeClick()).toBe(false)
  })

  it.each<[string, (canvas: ReturnType<typeof setUp>) => Promise<void>]>([
    ['a tap', ({ touch }) => touch('[/TouchA]')],
    ['a swipe', ({ move }) => move(70)],
    ['two fingers', ({ touch }) => touch('[TouchB>]')],
  ])('leaves %s alone', async (_, next) => {
    const canvas = setUp()

    await canvas.touch('[TouchA>]')
    await next(canvas)
    wait()

    expect(onLongPress).not.toHaveBeenCalled()
    expect(onLetGo).not.toHaveBeenCalled()
    expect(canBeClick()).toBe(true)
  })

  it('leaves a mouse and the empty canvas alone', async () => {
    const { touch } = setUp()

    await touch('[MouseLeft>]')
    wait()
    await touch('[TouchA>]', 'Nothing here')
    wait()

    expect(onLongPress).not.toHaveBeenCalled()
  })
})
