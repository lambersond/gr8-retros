/**
 * Test double for Ably LiveObjects that follows the semantics the app relies
 * on, so realtime races can be reproduced in Jest:
 *
 * - A write is only applied (locally and everywhere) once the server delivers
 *   it: `server.flush()` delivers queued messages in arrival order. Until then
 *   each client still sees its old state, like a real network round trip.
 * - Map keys are written independently; a plain object/array value is one
 *   value that is replaced as a whole (last delivered write wins).
 * - Paths are resolved when an operation is called, so a write through a path
 *   whose map was replaced in the meantime lands on the orphaned old map.
 *
 * Use with: jest.mock('@/utils/live-objects', () => ({ createLiveMap: fakeCreateLiveMap }))
 */
import type {
  LiveBatchContext,
  LivePath,
  LiveSubscription,
} from '@/types/live-objects'

const LIVE_MAP = Symbol('fakeLiveMap')

type FakeLiveMapValue = {
  [LIVE_MAP]: true
  entries: Record<string, unknown>
}
type Ref = { ref: string }
type ObjectData = Record<string, unknown>
type Op =
  | { kind: 'create'; id: string; entries: ObjectData }
  | { kind: 'set'; mapId: string; key: string; value: unknown }
  | { kind: 'remove'; mapId: string; key: string }
type Message = {
  ops: Op[]
  resolve: () => void
  reject: (error: Error) => void
}

const ROOT_ID = 'root'
/** Deep-copies a JSON value the way Ably stores it (undefined fields dropped). */
function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => clone(item)) as T
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, nested]) => nested !== undefined)
      .map(([key, nested]) => [key, clone(nested)]),
  ) as T
}
const isRef = (value: unknown): value is Ref =>
  typeof value === 'object' && value !== null && 'ref' in value
const isLiveMap = (value: unknown): value is FakeLiveMapValue =>
  typeof value === 'object' && value !== null && LIVE_MAP in value

/** Stand-in for `createLiveMap` / `LiveMap.create`. */
export function fakeCreateLiveMap(
  entries: Record<string, unknown> = {},
): unknown {
  return { [LIVE_MAP]: true, entries }
}

export class FakeLiveObjectsServer {
  readonly clients: FakeLiveObjectsClient[] = []
  private queue: Message[] = []
  private nextObjectId = 1
  private failures: Error[] = []

  /** Connects a client that starts from the server's current state. */
  connect(): FakeLiveObjectsClient {
    const client = new FakeLiveObjectsClient(this, this.clients[0])
    this.clients.push(client)
    return client
  }

  allocateId() {
    this.nextObjectId += 1
    return `obj-${this.nextObjectId}`
  }

  /** The next queued message is rejected instead of delivered. */
  failNextWrite(error = new Error('Fake Ably rejected the write')) {
    this.failures.push(error)
  }

  get pending() {
    return this.queue.length
  }

  send(ops: Op[]): Promise<void> {
    return new Promise((resolve, reject) => {
      this.queue.push({ ops, resolve, reject })
    })
  }

  /** Delivers every queued message, in order, to every client. */
  flush() {
    while (this.queue.length > 0) this.flushOne()
  }

  flushOne() {
    const message = this.queue.shift()
    if (!message) return
    const failure = this.failures.shift()
    if (failure) {
      message.reject(failure)
      return
    }
    for (const client of this.clients) client.apply(message.ops)
    message.resolve()
  }
}

export class FakeLiveObjectsClient {
  readonly root: LivePath
  /** Pass as the `useAbly()` mock return value. */
  readonly ably: unknown
  private objects = new Map<string, ObjectData>()
  private listeners = new Set<{ path: string[]; listener: () => void }>()

  constructor(
    private readonly server: FakeLiveObjectsServer,
    seedFrom?: FakeLiveObjectsClient,
  ) {
    if (seedFrom) {
      for (const [id, data] of seedFrom.objects)
        this.objects.set(id, clone(data))
    } else {
      this.objects.set(ROOT_ID, {})
    }
    this.root = this.pathObject([])
    this.ably = {
      channels: {
        get: () => ({ object: { get: async () => this.root } }),
      },
    }
  }

  apply(ops: Op[]) {
    const before = [...this.listeners].map(entry =>
      JSON.stringify(this.compactAt(entry.path)),
    )
    for (const op of ops) {
      if (op.kind === 'create') {
        this.objects.set(op.id, clone(op.entries))
      } else if (op.kind === 'set') {
        this.objects.get(op.mapId)![op.key] = clone(op.value)
      } else {
        delete this.objects.get(op.mapId)![op.key]
      }
    }
    for (const [index, entry] of [...this.listeners].entries()) {
      if (JSON.stringify(this.compactAt(entry.path)) !== before[index]) {
        entry.listener()
      }
    }
  }

  private resolveMapId(path: string[]): string | undefined {
    let id = ROOT_ID
    for (const segment of path) {
      const value = this.objects.get(id)?.[segment]
      if (!isRef(value)) return undefined
      id = value.ref
    }
    return id
  }

  private requireMapId(path: string[]): string {
    const id = this.resolveMapId(path)
    if (!id) throw new Error(`No LiveMap at path "${path.join('.')}"`)
    return id
  }

  private expand(value: unknown): unknown {
    if (!isRef(value)) return clone(value)
    const data = this.objects.get(value.ref) ?? {}
    return Object.fromEntries(
      Object.entries(data).map(([key, nested]) => [key, this.expand(nested)]),
    )
  }

  private compactAt(path: string[]): unknown {
    if (path.length === 0) return this.expand({ ref: ROOT_ID })
    const parentId = this.resolveMapId(path.slice(0, -1))
    if (!parentId) return undefined
    const value = this.objects.get(parentId)?.[path.at(-1)!]
    return value === undefined ? undefined : this.expand(value)
  }

  /** Turns a written value into ops: nested LiveMaps become new objects. */
  private materialize(value: unknown, ops: Op[]): unknown {
    if (!isLiveMap(value)) return clone(value)
    const id = this.server.allocateId()
    const entries = Object.fromEntries(
      Object.entries(value.entries).map(([key, nested]) => [
        key,
        this.materialize(nested, ops),
      ]),
    )
    ops.push({ kind: 'create', id, entries })
    return { ref: id }
  }

  private setOps(mapId: string, key: string, value: unknown): Op[] {
    const ops: Op[] = []
    const stored = this.materialize(value, ops)
    ops.push({ kind: 'set', mapId, key, value: stored })
    return ops
  }

  private batchContext(path: string[], ops: Op[]): LiveBatchContext {
    const mapId = this.requireMapId(path)
    return {
      get: key =>
        this.resolveMapId([...path, key])
          ? this.batchContext([...path, key], ops)
          : undefined,
      set: (key, value) => {
        ops.push(...this.setOps(mapId, key, value))
      },
      remove: key => {
        ops.push({ kind: 'remove', mapId, key })
      },
    }
  }

  private pathObject(path: string[]): LivePath {
    return {
      get: key => this.pathObject([...path, key]),
      set: (key, value) => {
        const mapId = this.requireMapId(path)
        return this.server.send(this.setOps(mapId, key, value))
      },
      remove: key => {
        const mapId = this.requireMapId(path)
        return this.server.send([{ kind: 'remove', mapId, key }])
      },
      compact: () => this.compactAt(path),
      subscribe: (listener): LiveSubscription => {
        const entry = {
          path,
          listener: () => listener({ object: this.pathObject(path) }),
        }
        this.listeners.add(entry)
        return { unsubscribe: () => this.listeners.delete(entry) }
      },
      batch: fn => {
        const ops: Op[] = []
        fn(this.batchContext(path, ops))
        return this.server.send(ops)
      },
    }
  }
}
