import { askBeforeLeaving, listenForLeaving } from './leaving'

describe('providers/ably/leaving', () => {
  it('asks only when told to, and keeps the connection open meanwhile', () => {
    const closeConnection = jest.fn()
    listenForLeaving()
    globalThis.addEventListener('beforeunload', closeConnection)
    const leave = () =>
      globalThis.dispatchEvent(new Event('beforeunload', { cancelable: true }))

    askBeforeLeaving(true)
    expect(leave()).toBe(false)
    expect(closeConnection).not.toHaveBeenCalled()

    askBeforeLeaving(false)
    expect(leave()).toBe(true)
    expect(closeConnection).toHaveBeenCalledTimes(1)
  })
})
