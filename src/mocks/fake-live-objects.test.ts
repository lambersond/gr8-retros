import { FakeLiveObjectsServer, fakeCreateLiveMap } from './fake-live-objects'

async function setup() {
  const server = new FakeLiveObjectsServer()
  const seed = server.connect()
  const ready = seed.root.set('votes', fakeCreateLiveMap())
  server.flush()
  await ready
  return { server, alice: server.connect(), bob: server.connect() }
}

describe('mocks/fake-live-objects', () => {
  it('replaces a plain object value as a whole: the last delivered write wins', async () => {
    const { server, alice, bob } = await setup()

    const writes = [
      alice.root.set('blob', { a: 1 }),
      bob.root.set('blob', { b: 2 }),
    ]
    server.flush()
    await Promise.all(writes)

    expect(alice.root.get('blob').compact()).toEqual({ b: 2 })
  })

  it('keeps concurrent writes to different keys of a LiveMap', async () => {
    const { server, alice, bob } = await setup()

    const writes = [
      alice.root.get('votes').set('alice', ['c1']),
      bob.root.get('votes').set('bob', ['c2']),
    ]
    expect(alice.root.get('votes').compact()).toEqual({})
    server.flush()
    await Promise.all(writes)

    expect(bob.root.get('votes').compact()).toEqual({
      alice: ['c1'],
      bob: ['c2'],
    })
  })

  it('sends a write made through a stale path to the replaced map', async () => {
    const { server, alice, bob } = await setup()

    const reset = alice.root.set('votes', fakeCreateLiveMap())
    const late = bob.root.get('votes').set('bob', ['c2'])
    server.flush()
    await Promise.all([reset, late])

    expect(alice.root.get('votes').compact()).toEqual({})
  })

  it('notifies subscribers of nested changes and applies batches atomically', async () => {
    const { server, alice, bob } = await setup()
    const listener = jest.fn()
    bob.root.get('votes').subscribe(listener)

    const write = alice.root.batch(context => {
      context.set('state', 'open')
      context.get('votes')!.set('alice', ['c1'])
    })
    server.flush()
    await write

    expect(listener).toHaveBeenCalledTimes(1)
    expect(bob.root.compact()).toMatchObject({
      state: 'open',
      votes: { alice: ['c1'] },
    })
  })

  it('rejects a write the server refuses without applying it', async () => {
    const { server, alice } = await setup()
    server.failNextWrite()

    const write = alice.root.get('votes').set('alice', ['c1'])
    server.flush()

    await expect(write).rejects.toThrow('rejected')
    expect(alice.root.get('votes').compact()).toEqual({})
  })
})
