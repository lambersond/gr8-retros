import { useCallback, useMemo } from 'react'
import { keyBy } from 'lodash'
import { readableOn } from './readable-on'
import { ALL_PALETTES, NOTE_COLORS, NOTE_PALETTE } from '@/constants'
import { useBoardColumns } from '@/providers/retro-board/columns'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import type { NoteLook } from './types'
import type { Column } from '@/types'

// The app's own colors have a stronger tone that looks more like paper. One that
// people picked for a column is used as it is.
const paperFor = ({ lightTitleBg }: Pick<Column, 'lightTitleBg'>) =>
  ALL_PALETTES.find(palette => palette.lightTitleBg === lightTitleBg)
    ?.lightBorder ?? lightTitleBg

/**
 * How a note looks: in the color that was picked for it or else that of its
 * column, and with the column's name. Paper is as bright in the dark.
 */
export function useNoteLook() {
  const { columns } = useBoardColumns()
  const byType = useMemo(() => keyBy(columns, 'columnType'), [columns])

  return useCallback(
    (column: string, color?: string): NoteLook => {
      const own = byType[column]
      const paper =
        NOTE_COLORS.find(({ name }) => name === color)?.paper ??
        paperFor(own ?? byType[NOTES_COLUMN] ?? NOTE_PALETTE)
      return {
        paper,
        ink: readableOn(paper),
        from:
          own && column !== NOTES_COLUMN
            ? [own.emoji, own.label].filter(Boolean).join(' ')
            : undefined,
      }
    },
    [byType],
  )
}
