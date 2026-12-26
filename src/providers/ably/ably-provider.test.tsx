import { StrictMode } from 'react'
import { act, render } from '@testing-library/react'
import { Realtime } from 'ably'
import { AblyProvider } from './ably-provider'

jest.mock('ably', () => ({ Realtime: jest.fn() }))
jest.mock('ably/liveobjects', () => ({ LiveObjects: {} }))
jest.mock('ably/react', () => ({
  AblyProvider: ({ children }: React.PropsWithChildren) => children,
}))
jest.mock('./ably-identity-guard', () => ({ AblyIdentityGuard: () => <></> }))

const client = {
  connect: jest.fn(),
  close: jest.fn(),
  connection: { state: 'initialized', on: jest.fn(), off: jest.fn() },
}

const Broken = () => {
  throw new Error('Not this time')
}

describe('providers/ably/AblyProvider', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.mocked(Realtime).mockImplementation(() => client as never)
  })
  afterEach(() => jest.useRealTimers())

  it('has one connection, for the board, while it is on the screen', () => {
    // Strict mode takes everything off the screen once and puts it back.
    const { unmount } = render(
      <AblyProvider boardId='a & b'>The board</AblyProvider>,
      { wrapper: StrictMode },
    )
    act(() => jest.runAllTimers())

    expect(Realtime).toHaveBeenCalledTimes(1)
    expect(Realtime).toHaveBeenCalledWith(
      expect.objectContaining({ authParams: { board: 'a%20%26%20b' } }),
    )
    expect(client.close).not.toHaveBeenCalled()

    unmount()
    act(() => jest.runAllTimers())

    expect(client.close).toHaveBeenCalledTimes(1)
  })

  it('tries again half a minute after it was refused, until they leave', () => {
    const { unmount } = render(
      <AblyProvider boardId='board-2'>The board</AblyProvider>,
    )
    const [, onFailed] =
      client.connection.on.mock.calls.find(([name]) => name === 'failed') ?? []
    client.connect.mockClear()

    onFailed()
    act(() => jest.advanceTimersByTime(29_999))
    expect(client.connect).not.toHaveBeenCalled()
    act(() => jest.advanceTimersByTime(1))
    expect(client.connect).toHaveBeenCalledTimes(1)

    onFailed()
    unmount()
    act(() => jest.runAllTimers())
    expect(client.connect).toHaveBeenCalledTimes(1)
  })

  it('has a new connection when the same board is opened again', () => {
    const open = () =>
      render(<AblyProvider boardId='board-3'>The board</AblyProvider>)
    open().unmount()
    open()

    expect(Realtime).toHaveBeenCalledTimes(2)
  })

  it('goes on with the same connection if React starts drawing over', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(
        <AblyProvider boardId='board-1'>
          <Broken />
        </AblyProvider>,
      ),
    ).toThrow('Not this time')

    render(<AblyProvider boardId='board-1'>The board</AblyProvider>)

    expect(Realtime).toHaveBeenCalledTimes(1)
  })
})
