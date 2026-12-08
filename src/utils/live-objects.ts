import { LiveMap } from 'ably/liveobjects'

/**
 * A new LiveObjects map to assign with `set`. Each key of a LiveMap is written
 * independently, so clients writing different keys never overwrite each other
 * (unlike a plain object value, which is replaced as a whole).
 */
export function createLiveMap(entries: Record<string, unknown> = {}): unknown {
  return LiveMap.create(entries as Parameters<typeof LiveMap.create>[0])
}
