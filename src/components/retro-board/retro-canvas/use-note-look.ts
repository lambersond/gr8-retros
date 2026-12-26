import { useCallback } from 'react'
import { useTheme } from 'next-themes'
import { readableOn } from './readable-on'
import { useColumnMap } from '@/components/column-badge'
import { NOTE_PALETTE } from '@/constants'
import { NOTES_COLUMN } from '@/utils/canvas/constants'
import type { NoteLook } from './types'

const LIGHT = {
  titleBg: NOTE_PALETTE.lightTitleBg,
  titleText: NOTE_PALETTE.lightTitleText,
}
const DARK = {
  titleBg: NOTE_PALETTE.darkTitleBg,
  titleText: NOTE_PALETTE.darkTitleText,
}

/** How a note looks: in the color of its column, as far as it has one, and with
 * its name. */
export function useNoteLook() {
  const columns = useColumnMap()
  const { resolvedTheme } = useTheme()
  const newNote = resolvedTheme === 'dark' ? DARK : LIGHT

  return useCallback(
    (column: string): NoteLook => {
      const own = columns[column]
      const { titleBg, titleText } = own ?? columns[NOTES_COLUMN] ?? newNote
      return {
        titleBg,
        titleText,
        text: readableOn(titleBg),
        from:
          own && column !== NOTES_COLUMN
            ? [own.emoji, own.label].filter(Boolean).join(' ')
            : undefined,
      }
    },
    [columns, newNote],
  )
}
