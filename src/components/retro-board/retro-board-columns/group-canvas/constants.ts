// Sizes on the canvas, in pixels at 100% zoom. Card heights are counted from the
// text rather than measured, so every screen works out the same layout.
export const CARD_WIDTH = 216
export const CARD_PADDING = 10
export const LINE_HEIGHT = 18
/** 192px of the board's 14px Arial. Change it along with the card's font. */
export const CHARS_PER_LINE = 27
/** The line under the text: the column it came from and who wrote it. */
export const CARD_FOOTER = 18

export const GAP = 12
/** Leaves room for a group's frame around a card between two lanes. */
export const LANE_WIDTH = 248
export const LANES = 4

export const GROUP_HEADER = 40
export const GROUP_PADDING = 10
export const GROUP_GAP = 8

export const MARGIN = 8
export const START_ZOOM = { min: 0.9, max: 1.25 }
/** Nothing can be put further than this from the top left corner. */
export const CANVAS_LIMIT = 10_000
