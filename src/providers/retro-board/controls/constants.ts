export const DEFAULT_TIMER_SECONDS = 300

// Votes each person may cast per round (a total, in single and multi mode).
export const MIN_VOTING_LIMIT = 1
export const MAX_VOTING_LIMIT = 100

export const MULTI_MODE_INFO =
  'Multi-mode allows users to vote for the same item multiple times. Single-mode allows only one vote per item.'

/**
 * The board's LiveMap of card or group id -> { x, y } on the Group step's canvas.
 * Each item is its own key, so people moving different items at the same time
 * never overwrite each other. Empty until something is moved.
 */
export const CANVAS_POSITIONS_KEY = 'canvasPositionsV1'
