export const PRIMARY_ACTION =
  'flex items-center gap-2 rounded-lg px-4 py-2 text-sm 2xl:text-base font-semibold text-text-primary bg-primary/85 hover:bg-primary dark:text-white dark:hover:bg-primary/90 shadow-sm transition-colors cursor-pointer'

export const SECONDARY_ACTION =
  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs 2xl:text-sm font-medium text-text-secondary border border-border-light hover:bg-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent'

/** Why something wasn't discussed, in the order they are counted up. */
export const LEFTOVER_REASONS = [
  'skipped',
  'without votes',
  'hidden by your filter',
] as const
