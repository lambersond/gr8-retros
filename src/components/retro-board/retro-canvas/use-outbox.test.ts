import { act, renderHook } from '@test-utils'
import { useOutbox } from './use-outbox'

const setUp = () => {
  const answers: { resolve: () => void; reject: () => void }[] = []
  const send = jest.fn<Promise<void>, [string[]]>(
    () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
  )
  const { result, unmount } = renderHook(() => useOutbox(send, 2))
  const answer = (how: 'resolve' | 'reject') =>
    act(async () => answers.shift()?.[how]())
  const add = (...items: string[]) => act(() => result.current.add(items))
  const waiting = () =>
    result.current.items.map(({ value, hasFailed }) =>
      hasFailed ? `${value} (failed)` : value,
    )
  return { send, answer, add, waiting, result, unmount }
}

describe('useOutbox', () => {
  it('sends one batch at a time, in order, while more is added', async () => {
    const { send, answer, add, waiting } = setUp()

    add('a')
    add('b')
    add('c', 'd')
    expect(send.mock.calls).toEqual([[['a']]])
    expect(waiting()).toEqual(['a', 'b', 'c', 'd'])

    await answer('resolve')
    expect(send).toHaveBeenLastCalledWith(['b', 'c'])
    await answer('resolve')
    expect(send).toHaveBeenLastCalledWith(['d'])
    await answer('resolve')
    expect(waiting()).toEqual([])
  })

  it('keeps what fails until it is tried again, and goes on with the rest', async () => {
    const { send, answer, add, waiting, result } = setUp()

    add('a')
    add('b')
    await answer('reject')
    expect(waiting()).toEqual(['a (failed)', 'b'])
    await answer('resolve')
    expect(waiting()).toEqual(['a (failed)'])
    expect(send).toHaveBeenCalledTimes(2)

    act(() => result.current.retry())
    expect(send).toHaveBeenLastCalledWith(['a'])
    // Again while it is on its way: that doesn't send it twice.
    act(() => result.current.retry())
    await answer('resolve')
    expect(waiting()).toEqual([])
    expect(send).toHaveBeenCalledTimes(3)
  })

  it('sends what is left after the screen it is on has gone', async () => {
    const { send, answer, add, unmount } = setUp()

    add('a')
    add('b')
    unmount()
    await answer('resolve')

    expect(send).toHaveBeenLastCalledWith(['b'])
  })
})
