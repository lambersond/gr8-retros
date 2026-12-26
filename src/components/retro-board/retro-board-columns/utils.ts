import type { ColumnConfig } from '@/types'

/**
 * A column's colors for both themes. `.column-colors` in globals.css picks the
 * right ones, because the server can't know which theme a browser uses.
 */
export const getColumnColors = ({
  light,
  dark,
}: Pick<ColumnConfig, 'light' | 'dark'>) =>
  ({
    '--column-light-bg': light.bg,
    '--column-light-border': light.border,
    '--column-light-title-bg': light.titleBg,
    '--column-light-title-text': light.titleText,
    '--column-dark-bg': dark.bg,
    '--column-dark-border': dark.border,
    '--column-dark-title-bg': dark.titleBg,
    '--column-dark-title-text': dark.titleText,
  }) as React.CSSProperties
