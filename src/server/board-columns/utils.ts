import type { UpdateBoardColumn } from './types'

const HEX_COLOR = /^#[\da-f]{6}$/i

/** A column's colors become part of the page's styles, so nothing else may. */
export const hasOnlyHexColors = (column: UpdateBoardColumn) =>
  [
    column.lightBg,
    column.lightBorder,
    column.lightTitleBg,
    column.lightTitleText,
    column.darkBg,
    column.darkBorder,
    column.darkTitleBg,
    column.darkTitleText,
  ].every(color => HEX_COLOR.test(color))
