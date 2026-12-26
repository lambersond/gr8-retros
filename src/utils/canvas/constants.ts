// Sizes on the canvas, in pixels at 100% zoom. Card heights are counted from the
// text rather than measured, so every screen works out the same layout.
export const CARD_WIDTH = 216
export const CARD_PADDING = 10
export const LINE_HEIGHT = 18
/** 192px of the board's 14px Arial. Change it along with the card's font. */
export const CHARS_PER_LINE = 27
/** The line under the text: who wrote it. */
export const CARD_FOOTER = 18
/** Even a single word gets a note that looks like one. */
export const MIN_LINES = 3

export const GAP = 12
/** From one card to the next beside it, with room for a group's frame. */
export const LANE_WIDTH = 248

export const GROUP_HEADER = 40
export const GROUP_PADDING = 10
export const GROUP_GAP = 8

/** Nothing can be put further than this from the middle. */
export const CANVAS_LIMIT = 10_000

export const MAX_NOTE_LENGTH = 255
/** Pasting more than this is more likely a mistake than a list of notes. */
export const MAX_PASTED_NOTES = 50
/** Together they have to fit in one Ably message, which holds 64 KB. */
export const MAX_NOTES_PER_SAVE = 25
export const MAX_CHANGES_PER_SAVE = 50

/** Back to the color a note has when nobody picks one. */
export const AUTO_COLOR = 'auto'

/** The column of notes that were made on a canvas. */
export const NOTES_COLUMN = 'NOTES'

/** Instead of who wrote a note, on boards that keep that to themselves. */
export const ANONYMOUS = 'Anonymous'
