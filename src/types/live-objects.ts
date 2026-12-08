/**
 * The subset of Ably LiveObjects' PathObject API this app uses.
 *
 * The full types live in `ably/liveobjects`, but that module's .d.mts export
 * has resolution issues in some IDE TS servers, so we declare just what we
 * need. A path is resolved when an operation is called: a write through a
 * path whose map has since been replaced targets the old (now orphaned) map.
 */
export type LiveSubscription = { unsubscribe(): void }

export interface LiveBatchContext {
  get(key: string): LiveBatchContext | undefined
  set(key: string, value: unknown): void
  remove(key: string): void
}

export interface LivePath {
  get(key: string): LivePath
  /** Resolves once Ably has accepted the write and it is applied locally. */
  set(key: string, value: unknown): Promise<void>
  /** Resolves once Ably has accepted the removal and it is applied locally. */
  remove(key: string): Promise<void>
  /** The value at this path as plain JSON (nested maps expanded). */
  compact(): unknown
  /** Called whenever the value at this path, or anything nested in it, changes. */
  subscribe(listener: (event: { object: LivePath }) => void): LiveSubscription
  /** Sends every operation made in `fn` as one atomic message. */
  batch(fn: (context: LiveBatchContext) => void): Promise<void>
}
