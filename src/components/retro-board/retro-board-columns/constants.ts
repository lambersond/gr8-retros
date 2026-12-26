import clsx from 'clsx'

export const COLUMN_CONTAINER_CLASSES = clsx(
  'flex-1 min-h-0 overflow-hidden',
  'flex gap-3 sm:gap-0 overflow-x-auto overflow-y-hidden snap-x snap-mandatory scroll-smooth pt-1 pb-3 [-webkit-overflow-scrolling:touch]',
)

/** Side by side on a wide screen. Any more scroll. */
export const MAX_VISIBLE_COLUMNS = 4

export const COLUMN_CLASSES = clsx(
  'snap-start shrink-0 min-h-0',
  'px-3 sm:px-2',
  'w-full min-w-[320px]', // < md: 1 column at a time
  'md:w-1/2', // md: 2 columns
  // xl: an equal share, up to max-w. From the number of columns, not with
  // `grow`: a browser may draw the first ones before it has the rest.
  'xl:basis-(--column-basis) lg:max-w-[420px]',
)
