import { askBeforeLeaving, listenForLeaving } from './leaving'

describe('providers/ably/leaving', () => {
  it('asks as long as anything needs it to, and keeps the connection open meanwhile', () => {
    const closeConnection = jest.fn()
    listenForLeaving()
    globalThis.addEventListener('beforeunload', closeConnection)
    const leave = () =>
      globalThis.dispatchEvent(new Event('beforeunload', { cancelable: true }))

    const stops = [askBeforeLeaving(), askBeforeLeaving()]
    expect(leave()).toBe(false)
    stops[0]()
    expect(leave()).toBe(false)
    expect(closeConnection).not.toHaveBeenCalled()

    stops[1]()
    expect(leave()).toBe(true)
    expect(closeConnection).toHaveBeenCalledTimes(1)
  })
})
