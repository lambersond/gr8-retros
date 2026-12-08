/** Root LiveObjects key of the shared facilitator roll. */
export const DICE_SESSION_KEY = 'facilitatorRollV1'

/** A participant still pending or choosing after this long is lagging. */
export const LAGGING_AFTER_MS = 20_000

/**
 * The roll is kept on the board, so a reload days later still finds it. One
 * that was already this old when a client first saw it is history: it never
 * prompts, finalizes, or asks before being restarted.
 */
export const STALE_SESSION_MS = 2 * 60 * 60 * 1000

/** How long a refused choice of the roll's winner as facilitator waits to retry. */
export const FACILITATOR_RETRY_MS = 500

/**
 * How long after sending an end this client may still make its winner the
 * facilitator once the roll shows it. Matches Ably's connection state TTL:
 * after a longer drop the client rejoins as a new connection, and the room may
 * have released or replaced that facilitator in the meantime.
 */
export const WINNER_END_MAX_AGE_MS = 2 * 60 * 1000
