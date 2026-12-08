export type PhaseChipProps = {
  label: string
  tooltip: string
  className: string
  /** A number shown in a pill after the label, announced as `phrase`. */
  count?: { value: number; phrase: string }
}
