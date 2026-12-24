/**
 * Runs a LiveObjects write so that every failure arrives as a rejection. Ably
 * throws synchronously, rather than rejecting, when the channel can't take
 * writes (detached, suspended or failed); without this the error escapes the
 * caller, e.g. out of an effect and into the error boundary.
 *
 * Kept apart from `live-objects.ts`, which tests replace with a fake.
 */
export async function toWritePromise(
  write: () => Promise<void>,
): Promise<void> {
  await write()
}

/** Ably's code for why a write failed, for reporting it. */
export function writeErrorCode(error: unknown) {
  const code = (error as { code?: unknown } | undefined)?.code
  return typeof code === 'number' ? code : undefined
}
