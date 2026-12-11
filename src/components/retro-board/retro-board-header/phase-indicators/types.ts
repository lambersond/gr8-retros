import type { CountPillProps } from '@/components/retro-board/count-pill'

export type PhaseChipProps = {
  label: string
  tooltip: string
  className: string
  /** A number shown in a pill after the label, announced as `phrase`. */
  count?: CountPillProps
}
