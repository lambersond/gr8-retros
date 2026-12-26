import { NOTE_PALETTE, RETRO_THEMES } from '@/constants'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import type { Column } from '@/types'

const standardTheme = RETRO_THEMES.find(t => t.id === 'standard')!

export function buildDefaultColumnData() {
  return standardTheme.columns.map((col, index) => ({
    index,
    ...col,
  }))
}

/**
 * For notes that were made on a canvas. It is there once there is one, and comes
 * first: at the end it can be off the screen, and the notes would seem lost.
 */
export const buildNotesColumn = () => ({
  index: -1,
  columnType: NOTES_COLUMN,
  label: 'Notes',
  ...NOTE_PALETTE,
})

export function toColumnConfig(column: Column) {
  return {
    label: column.label,
    index: column.index,
    emoji: column.emoji ?? undefined,
    tagline: column.tagline ?? undefined,
    placeholder: column.placeholder ?? undefined,
    light: {
      bg: column.lightBg,
      border: column.lightBorder,
      titleBg: column.lightTitleBg,
      titleText: column.lightTitleText,
    },
    dark: {
      bg: column.darkBg,
      border: column.darkBorder,
      titleBg: column.darkTitleBg,
      titleText: column.darkTitleText,
    },
  }
}

export function toColumnConfigMap(columns: Column[]) {
  const map: Record<string, ReturnType<typeof toColumnConfig>> = {}
  for (const col of columns) {
    map[col.columnType] = toColumnConfig(col)
  }
  return map
}
